import { Component, inject } from '@angular/core';
import { MapStateService, RADIUS_OPTIONS } from '../core/map-state';
import { TimeSlot, toIsoDay } from '../core/alert-filters';
import { LEVELS } from '../core/models/nearby-alert.model';
import { NetIcon } from '../net-icon/net-icon';

interface DayOption {
  iso: string;
  label: string; // « Auj. », « Lun », …
  num: number; // numéro du jour dans le mois
}

/**
 * Filtres de la liste des alertes, affichés dans l'en-tête du panneau.
 * Ils n'agissent pas sur la carte (sauf le cercle du rayon, simple repère visuel).
 */
@Component({
  imports: [NetIcon],
  selector: 'app-filters',
  styleUrl: './filters.css',
  templateUrl: './filters.html',
})
export class Filters {
  protected state = inject(MapStateService);

  protected readonly radiusOptions = RADIUS_OPTIONS;
  protected readonly slots: TimeSlot[] = ['Matin', 'Après-midi', 'Soir'];
  protected readonly levels = LEVELS;

  // Les 7 prochains jours : une alerte de beach est rarement prévue plus loin
  protected readonly days: DayOption[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const weekday = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
    return {
      iso: toIsoDay(d),
      label: i === 0 ? 'Auj.' : weekday.charAt(0).toUpperCase() + weekday.slice(1),
      num: d.getDate(),
    };
  });

  protected onLevelChange(value: string) {
    this.state.levelId.set(value === '' ? null : Number(value));
  }
}
