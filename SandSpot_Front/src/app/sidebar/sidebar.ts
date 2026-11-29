import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SpotDetail } from '../spot-detail/spot-detail';
import { Filters } from '../filters/filters';
import { NetIcon } from '../net-icon/net-icon';
import { MapStateService, RADIUS_OPTIONS } from '../core/map-state';
import { filterAlerts } from '../core/alert-filters';
import { coarsen } from '../core/location-privacy';
import { AlertService } from '../core/alert';
import { AlertEditorService } from '../core/alert-editor';
import { formatWhen } from '../core/alert-format';

/**
 * Panneau flottant posé sur la carte, à deux modes :
 * - liste des alertes à proximité (avec ses filtres) ;
 * - détail de la zone sélectionnée sur la carte.
 */
@Component({
  imports: [SpotDetail, Filters, NetIcon],
  selector: 'app-sidebar',
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  protected state = inject(MapStateService);
  private alertService = inject(AlertService);
  protected alertEditor = inject(AlertEditorService);
  private router = inject(Router);

  // Alertes des 7 prochains jours (GET /api/alerts, chargées par AlertService), filtrées ici
  protected readonly alerts = computed(() => {
    // La position est arrondie (≈ 1 km), comme si ces critères partaient au serveur
    const ref = this.state.reference();
    const point = coarsen(ref.lat, ref.lng);
    return filterAlerts(this.alertService.upcoming(), {
      lat: point.lat,
      lng: point.lng,
      radiusKm: this.state.radiusKm(),
      days: this.state.days(),
      slots: this.state.slots(),
      ball: this.state.ball(),
      net: this.state.net(),
      freeSpotsOnly: this.state.freeSpotsOnly(),
      levelId: this.state.levelId(),
    });
  });

  /** Rayon suivant, proposé quand la liste est vide (« Élargir à 25 km »). */
  protected readonly nextRadius = computed(
    () => RADIUS_OPTIONS.find((r) => r > this.state.radiusKm()) ?? null,
  );

  protected readonly formatWhen = formatWhen;

  protected openDetail(id: number) {
    this.router.navigate(['/alertes', id]);
  }

  protected formatDistance(km: number): string {
    return `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
  }
}
