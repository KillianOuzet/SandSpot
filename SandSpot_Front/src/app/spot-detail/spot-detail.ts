import { Component, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { Zone } from '../core/zone';
import { ZoneWeather } from '../zone-weather/zone-weather';
import { AlertService } from '../core/alert';
import { AlertEditorService } from '../core/alert-editor';
import { formatWhen } from '../core/alert-format';
import { ZoneReviews } from '../zone-reviews/zone-reviews';

@Component({
  imports: [ZoneReviews, ZoneWeather],
  selector: 'app-spot-detail',
  styleUrl: './spot-detail.css',
  templateUrl: './spot-detail.html',
})
export class SpotDetail {
  private alertService = inject(AlertService);
  protected alertEditor = inject(AlertEditorService);
  private router = inject(Router);

  // Zone sélectionnée sur la carte
  zone = input.required<Zone>();

  // Prévient le parent qu'on veut revenir à la liste des alertes
  back = output<void>();

  /** Alertes à venir sur ce terrain, tirées de la liste déjà chargée (pas de requête en plus). */
  protected readonly alerts = computed(() => {
    const now = new Date();
    return this.alertService
      .upcoming()
      .filter((a) => a.zoneId === this.zone().id && a.dateTime > now);
  });

  protected readonly formatWhen = formatWhen;

  protected openDetail(id: number) {
    this.router.navigate(['/alertes', id]);
  }
}
