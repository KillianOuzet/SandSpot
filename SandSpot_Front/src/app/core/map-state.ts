import { Injectable, computed, signal } from '@angular/core';
import { Zone } from './zone';
import { TimeSlot } from './alert-filters';

/**
 * Point autour duquel on mesure le rayon de proximité.
 * Les coordonnées sont exactes et restent en mémoire dans l'onglet (jamais stockées) :
 * passer par `coarsen()` (core/location-privacy.ts) avant tout envoi au serveur.
 */
export interface ReferencePoint {
  lat: number;
  lng: number;
  source: 'position' | 'carte'; // position GPS de l'utilisateur ou centre de la carte
}

export const RADIUS_OPTIONS = [5, 10, 25, 50] as const;
const DEFAULT_RADIUS = 10;

/**
 * État partagé de la page carte.
 *
 * Les filtres écrivent dans ce service, le panneau des alertes et la carte le lisent.
 * Les filtres ne portent que sur la liste des alertes : la carte affiche toujours tous
 * les terrains, elle montre seulement le cercle du rayon comme repère visuel.
 */
@Injectable({
  providedIn: 'root',
})
export class MapStateService {
  // --- Point de référence du rayon (La Rochelle par défaut) ---
  readonly reference = signal<ReferencePoint>({ lat: 46.155, lng: -1.155, source: 'carte' });
  readonly locating = signal(false);
  readonly locateError = signal<string | null>(null);

  // --- Filtres de la liste ---
  readonly radiusKm = signal<number>(DEFAULT_RADIUS);
  readonly days = signal<readonly string[]>([]);
  readonly slots = signal<readonly TimeSlot[]>([]);
  readonly ball = signal(false);
  readonly net = signal(false);
  readonly freeSpotsOnly = signal(false);
  readonly levelId = signal<number | null>(null);

  /** Nombre de filtres actifs (hors rayon, toujours appliqué), affiché sur le bouton « Filtres ». */
  readonly activeFilterCount = computed(
    () =>
      (this.days().length > 0 ? 1 : 0) +
      (this.slots().length > 0 ? 1 : 0) +
      (this.ball() ? 1 : 0) +
      (this.net() ? 1 : 0) +
      (this.freeSpotsOnly() ? 1 : 0) +
      (this.levelId() !== null ? 1 : 0),
  );

  // --- Sélection et affichage ---
  readonly selectedZone = signal<Zone | null>(null);
  /** Demande de centrer la carte sur un terrain choisi hors de la carte (barre de recherche). */
  readonly focusRequest = signal<{ zone: Zone } | null>(null);
  readonly panelOpen = signal(true);
  readonly filtersOpen = signal(false);

  toggleDay(isoDay: string) {
    this.days.update((list) => toggle(list, isoDay));
  }

  toggleSlot(slot: TimeSlot) {
    this.slots.update((list) => toggle(list, slot));
  }

  resetFilters() {
    this.radiusKm.set(DEFAULT_RADIUS);
    this.days.set([]);
    this.slots.set([]);
    this.ball.set(false);
    this.net.set(false);
    this.freeSpotsOnly.set(false);
    this.levelId.set(null);
  }

  /** Le centre de la carte devient la référence (appelé par la carte quand on la déplace). */
  setMapCenter(lat: number, lng: number) {
    if (this.reference().source === 'carte') {
      this.reference.set({ lat, lng, source: 'carte' });
    }
  }

  useMapCenter() {
    this.locateError.set(null);
    this.reference.update((r) => ({ ...r, source: 'carte' }));
  }

  /** Demande la position GPS au navigateur ; en cas de refus, on reste sur le centre de la carte. */
  locateMe() {
    if (!('geolocation' in navigator)) {
      this.locateError.set("La géolocalisation n'est pas disponible sur cet appareil.");
      return;
    }
    this.locating.set(true);
    this.locateError.set(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        this.reference.set({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: 'position',
        });
      },
      () => {
        this.locating.set(false);
        this.locateError.set('Position refusée : le rayon part du centre de la carte.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  selectZone(zone: Zone) {
    this.selectedZone.set(zone);
    this.panelOpen.set(true);
  }

  /** Sélectionne un terrain et demande à la carte de le mettre en avant, comme un clic sur son pin. */
  focusZone(zone: Zone) {
    this.selectZone(zone);
    this.focusRequest.set({ zone });
  }

  clearSelection() {
    this.selectedZone.set(null);
  }
}

function toggle<T>(list: readonly T[], item: T): readonly T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
