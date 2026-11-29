import { Component, computed, inject } from '@angular/core';
import { SpotDetail } from '../spot-detail/spot-detail';
import { Filters } from '../filters/filters';
import { NetIcon } from '../net-icon/net-icon';
import { MapStateService, RADIUS_OPTIONS } from '../core/map-state';
import { filterAlerts } from '../core/alert-filters';
import { coarsen } from '../core/location-privacy';
import { MOCK_NEARBY_ALERTS } from '../core/mock-nearby-alerts';
import { LEVELS } from '../core/models/nearby-alert.model';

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

  // TODO : remplacer par un appel à l'API (GET /api/alerts avec les mêmes critères)
  protected readonly alerts = computed(() => {
    // Ces critères seront envoyés au serveur : la position y est donc arrondie (≈ 1 km)
    const ref = this.state.reference();
    const point = coarsen(ref.lat, ref.lng);
    return filterAlerts(MOCK_NEARBY_ALERTS, {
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

  protected formatWhen(date: Date): string {
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const hour = `${date.getHours()}h${date.getMinutes() ? String(date.getMinutes()).padStart(2, '0') : ''}`;

    if (date.toDateString() === today.toDateString()) return `Aujourd'hui, ${hour}`;
    if (date.toDateString() === tomorrow.toDateString()) return `Demain, ${hour}`;
    const day = date.toLocaleDateString('fr-FR', { weekday: 'long' });
    return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${hour}`;
  }

  protected formatDistance(km: number): string {
    return `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
  }

  protected levelName(id: number): string {
    return LEVELS.find((l) => l.id === id)?.name ?? '';
  }
}
