import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { ZoneService, Zone } from '../core/zone';
import { MapStateService } from '../core/map-state';
import { AlertService } from '../core/alert';
import { AlertEditorService } from '../core/alert-editor';

@Component({
  selector: 'app-map',
  styleUrl: './map.css',
  templateUrl: './map.html',
})
export class Map implements AfterViewInit, OnDestroy {
  private map!: L.Map;
  private lastMarkerSelected: L.Marker | null = null;
  private markerClusterGroup!: L.MarkerClusterGroup;
  private resizeObserver?: ResizeObserver;
  private radiusCircle?: L.Circle;
  private userMarker?: L.CircleMarker;
  // Marqueur de chaque terrain, pour mettre à jour son pin quand les alertes changent
  private markersByZone = new globalThis.Map<number, L.Marker>();

  private mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  private zoneService = inject(ZoneService);
  protected state = inject(MapStateService);
  private alertService = inject(AlertService);
  protected alertEditor = inject(AlertEditorService);

  /** Nombre d'alertes à venir par terrain : un terrain avec alerte passe en corail. */
  private readonly alertCountByZone = computed(() => {
    const counts = new globalThis.Map<number, number>();
    for (const a of this.alertService.upcoming()) {
      if (a.dateTime > new Date()) counts.set(a.zoneId, (counts.get(a.zoneId) ?? 0) + 1);
    }
    return counts;
  });

  constructor() {
    // Quand une alerte est créée, modifiée ou supprimée, on redessine les pins concernés
    effect(() => {
      this.alertCountByZone();
      this.markersByZone.forEach((marker) =>
        this.setMarkerSelected(marker, marker === this.lastMarkerSelected),
      );
    });

    // Quand la sélection est annulée (ex. « Retour à la liste »), on remet le marqueur par défaut
    effect(() => {
      if (this.state.selectedZone() === null && this.lastMarkerSelected) {
        this.setMarkerSelected(this.lastMarkerSelected, false);
        this.lastMarkerSelected = null;
      }
    });

    // Sélection venue d'ailleurs que d'un clic sur un pin (ex. la barre de recherche) :
    // on met le pin en avant et on centre la carte dessus, comme pour un clic.
    // Un nouvel objet à chaque demande : rechercher deux fois le même terrain recentre la carte.
    effect(() => {
      const request = this.state.focusRequest();
      if (!request || !this.map) return;
      const marker = this.markersByZone.get(request.zone.id);
      if (marker) this.highlightAndCenter(marker);
    });

    // Le cercle du rayon suit le point de référence et le rayon choisi.
    // Les signaux sont lus avant le test sur la carte pour que l'effet reste abonné.
    effect(() => {
      const ref = this.state.reference();
      const radiusKm = this.state.radiusKm();
      if (this.map) this.drawRadius(ref.lat, ref.lng, radiusKm, ref.source === 'position');
    });

    // Quand l'utilisateur choisit « Ma position », on centre la carte sur son cercle
    effect(() => {
      const ref = this.state.reference();
      if (this.map && ref.source === 'position') {
        this.fitRadius();
      }
    });
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.loadZones();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  private initMap(): void {
    const container = this.mapEl().nativeElement;
    const ref = this.state.reference();

    this.map = L.map(container, {
      zoomControl: false,
    }).setView([ref.lat, ref.lng], 12); // Centré sur La Rochelle

    // Fond OpenStreetMap (gratuit, sans clé). Ses couleurs sont adoucies en CSS
    // (voir .leaflet-tile-pane dans styles.css) pour que les pins ressortent.
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(this.map);

    // En mode « Centre de la carte », le rayon suit le déplacement de la carte
    this.map.on('moveend', () => {
      const center = this.map.getCenter();
      this.state.setMapCenter(center.lat, center.lng);
    });

    // Initialisation du groupe de cluster
    this.markerClusterGroup = L.markerClusterGroup({
      disableClusteringAtZoom: 16, // À partir d'un certain zoom, on sépare tout
      spiderfyOnMaxZoom: true, // Si des points sont au millimètre près, ils s'écartent en toile d'araignée
    });

    this.map.addLayer(this.markerClusterGroup);

    // Leaflet calcule sa taille une seule fois : on le prévient quand son conteneur change
    // (fenêtre redimensionnée, panneau mobile qui s'agrandit…) pour éviter des tuiles grises.
    this.resizeObserver = new ResizeObserver(() => this.map.invalidateSize());
    this.resizeObserver.observe(container);

    this.drawRadius(ref.lat, ref.lng, this.state.radiusKm(), false);
  }

  /**
   * Cercle du rayon de proximité : simple repère visuel pour savoir quelles alertes
   * sont prises en compte dans la liste. Il ne masque aucun terrain de la carte.
   */
  private drawRadius(lat: number, lng: number, radiusKm: number, showUser: boolean): void {
    const center: L.LatLngExpression = [lat, lng];

    if (!this.radiusCircle) {
      this.radiusCircle = L.circle(center, {
        radius: radiusKm * 1000,
        color: '#0E7A6C',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#2FB8A6',
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(this.map);
    } else {
      this.radiusCircle.setLatLng(center);
      this.radiusCircle.setRadius(radiusKm * 1000);
    }

    // Point bleu de l'utilisateur, seulement quand on utilise sa position GPS
    if (showUser) {
      if (!this.userMarker) {
        this.userMarker = L.circleMarker(center, {
          radius: 7,
          color: '#fff',
          weight: 3,
          fillColor: '#3B82F6',
          fillOpacity: 1,
          interactive: false,
        }).addTo(this.map);
      } else {
        this.userMarker.setLatLng(center);
      }
    } else if (this.userMarker) {
      this.userMarker.remove();
      this.userMarker = undefined;
    }
  }

  /**
   * Construit l'icône d'un terrain.
   * - La COULEUR dit ce qu'est le terrain : turquoise = spot, corail = alerte en cours
   *   (comme dans la légende).
   * - La SÉLECTION se voit par la forme : pin plus grand, contour blanc et ombre.
   *   Elle ne change jamais la couleur, pour ne pas faire croire à une alerte.
   */
  private buildPinIcon(isSelected: boolean, alertCount: number): L.DivIcon {
    const fill = alertCount > 0 ? '#FF7A5C' : '#2FB8A6';
    const [w, h] = isSelected ? [34, 42] : [26, 32];
    const outline = isSelected ? 'stroke="#fff" stroke-width="1.6"' : '';
    const shadow = isSelected ? 'filter:drop-shadow(0 3px 4px rgba(74,66,55,0.35));' : '';

    const badge =
      alertCount > 0
        ? `<div style="position:absolute;top:-3px;right:-4px;width:15px;height:15px;
           border-radius:50%;background:#FF7A5C;color:#fff;font-size:9px;
           display:flex;align-items:center;justify-content:center;
           font-family:sans-serif;border:1.5px solid #fff;">${alertCount}</div>`
        : '';

    const svg = `
      <div style="position:relative;width:${w}px;height:${h}px;${shadow}">
        <svg width="${w}" height="${h}" viewBox="0 0 24 30" style="overflow:visible">
          <path d="M12 1C6.9 1 3 5 3 10c0 6.5 9 18 9 18s9-11.5 9-18c0-5-3.9-9-9-9z" fill="${fill}" ${outline}/>
          <g transform="translate(6.5,4.5)" stroke="#fff" stroke-width="1.3" fill="none">
            <circle cx="5.5" cy="5.5" r="4.7"/>
            <path d="M5.5 0.8c1.6 1.6 1.6 3.7 0 4.7s-1.6 3.1 0 4.7"/>
            <path d="M0.8 4c1.6-1 3.7-1 4.7 0s3.1 1 4.7 0"/>
          </g>
        </svg>
        ${badge}
      </div>`;

    return L.divIcon({
      html: svg,
      className: 'custom-pin',
      iconSize: [w, h],
      iconAnchor: [w / 2, h], // la pointe reste sur les coordonnées exactes, quelle que soit la taille
      popupAnchor: [0, -h + 4],
    });
  }

  /**
   * Recentre la carte sur la position de l'utilisateur et revient à la vue de départ :
   * tout le cercle du rayon visible. Le zoom s'adapte donc au rayon choisi (5 à 50 km).
   */
  protected recenterOnUser(): void {
    if (this.state.reference().source !== 'position') return;
    this.fitRadius();
  }

  /** Cadre la carte sur le cercle du rayon, dans la partie que le panneau ne recouvre pas. */
  private fitRadius(): void {
    if (!this.radiusCircle) return;

    const margin = 24;
    const mapRect = this.mapEl().nativeElement.getBoundingClientRect();
    const panelRect = document.querySelector('app-sidebar .panel')?.getBoundingClientRect();

    // Marge supplémentaire du côté du panneau : à gauche sur grand écran, en bas sur mobile
    let topLeft = L.point(margin, margin);
    let bottomRight = L.point(margin, margin);
    if (panelRect) {
      const isBottomSheet = panelRect.width > mapRect.width * 0.8;
      if (isBottomSheet) {
        bottomRight = L.point(margin, mapRect.bottom - panelRect.top + margin);
      } else {
        topLeft = L.point(panelRect.right - mapRect.left + margin, margin);
      }
    }

    this.map.fitBounds(this.radiusCircle.getBounds(), {
      paddingTopLeft: topLeft,
      paddingBottomRight: bottomRight,
    });
  }

  /**
   * Centre la carte sur un point, mais dans la partie de la carte que le panneau flottant
   * ne recouvre pas : à droite du panneau sur grand écran, au-dessus sur mobile.
   * Zoom 16 = niveau où les groupes se séparent (disableClusteringAtZoom) :
   * le pin sélectionné reste visible au lieu de retourner dans un groupe.
   */
  private centerInVisibleArea(latlng: L.LatLng, zoom = 16): void {
    const mapRect = this.mapEl().nativeElement.getBoundingClientRect();
    // Le panneau appartient à un autre composant : on lit seulement sa position à l'écran
    const panelRect = document.querySelector('app-sidebar .panel')?.getBoundingClientRect();

    let dx = 0;
    let dy = 0;
    if (panelRect) {
      const isBottomSheet = panelRect.width > mapRect.width * 0.8;
      if (isBottomSheet) {
        // Zone libre = au-dessus du panneau
        const freeHeight = panelRect.top - mapRect.top;
        dy = freeHeight / 2 - mapRect.height / 2;
      } else {
        // Zone libre = à droite du panneau
        const freeLeft = panelRect.right - mapRect.left;
        dx = (freeLeft + mapRect.width) / 2 - mapRect.width / 2;
      }
    }

    // Le centre de la carte est décalé pour que le point tombe au milieu de la zone libre
    const target = this.map.project(latlng, zoom).subtract(L.point(dx, dy));
    this.map.setView(this.map.unproject(target, zoom), zoom);
  }

  /** Met un marqueur en état sélectionné (ou non) : icône + premier plan. */
  private setMarkerSelected(marker: L.Marker, selected: boolean): void {
    const zoneId = (marker.options as { zoneId?: number }).zoneId;
    const count = zoneId !== undefined ? (this.alertCountByZone().get(zoneId) ?? 0) : 0;
    marker.setIcon(this.buildPinIcon(selected, count));
    marker.setZIndexOffset(selected ? 1000 : 0); // au-dessus des pins voisins
  }

  private loadZones(): void {
    this.zoneService.fetchZones().subscribe({
      next: (zones: Zone[]) => {
        this.addSpotsToMap(zones);
      },
      error: (err) => console.error('Erreur lors de la récupération des zones', err),
    });
  }

  private addSpotsToMap(zones: Zone[]): void {
    this.markerClusterGroup.clearLayers();
    this.markersByZone.clear();

    zones.forEach((zone) => {
      const marker = L.marker([zone.latitude, zone.longitude], {
        icon: this.buildPinIcon(false, this.alertCountByZone().get(zone.id) ?? 0),
        title: zone.name,
        zoneId: zone.id, // option personnalisée, relue par setMarkerSelected
      } as L.MarkerOptions);
      this.markersByZone.set(zone.id, marker);

      marker.on('click', () => {
        this.highlightAndCenter(marker);
        // Le panneau latéral affiche le détail de la zone sélectionnée
        this.state.selectZone(zone);
      });

      this.markerClusterGroup.addLayer(marker);
    });

    // Terrain choisi avant que la carte ne soit prête (recherche lancée depuis une autre page)
    const selected = this.state.selectedZone();
    const marker = selected ? this.markersByZone.get(selected.id) : undefined;
    if (marker) this.highlightAndCenter(marker);
  }

  /** Met un pin en état sélectionné (et relâche le précédent), puis centre la carte dessus. */
  private highlightAndCenter(marker: L.Marker): void {
    if (this.lastMarkerSelected && this.lastMarkerSelected !== marker) {
      this.setMarkerSelected(this.lastMarkerSelected, false);
    }
    this.setMarkerSelected(marker, true);
    this.lastMarkerSelected = marker;

    // On attend que le panneau ait pris sa taille (mode détail) avant de centrer
    setTimeout(() => this.centerInVisibleArea(marker.getLatLng()), 50);
  }
}
