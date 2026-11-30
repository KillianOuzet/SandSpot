import { Component, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Alert } from '../core/models/alert.model';
import { AlertService } from '../core/alert';
import { AlertEditorService } from '../core/alert-editor';
import { formatWhen } from '../core/alert-format';
import { UnreadService } from '../core/unread';

type AlertStatus = 'upcoming' | 'full' | 'done';

const STATUS_LABELS: Record<AlertStatus, string> = {
  upcoming: 'À venir',
  full: 'Complet',
  done: 'Terminée',
};

/** Carte d'une alerte dans « Mes alertes » (maquette, écrans 12 et 13). */
@Component({
  selector: 'app-alert-card',
  imports: [],
  templateUrl: './alert-card.html',
  styleUrls: ['./alert-card.css'],
})
export class AlertCard {
  private router = inject(Router);
  private alertService = inject(AlertService);
  protected alertEditor = inject(AlertEditorService);
  private unread = inject(UnreadService);

  alert = input.required<Alert>();

  protected readonly leaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly status = computed<AlertStatus>(() => {
    const a = this.alert();
    if (a.dateTime <= new Date()) return 'done';
    return a.players >= a.maxPlayers ? 'full' : 'upcoming';
  });

  protected readonly statusLabel = computed(() => STATUS_LABELS[this.status()]);
  protected readonly when = computed(() => formatWhen(this.alert().dateTime));

  /** Messages non lus dans le chat de cette alerte (0 si aucun). */
  protected readonly unreadCount = computed(() => this.unread.countFor(this.alert().id));

  protected openDetail() {
    this.router.navigate(['/alertes', this.alert().id]);
  }

  /** Quitter le groupe : l'alerte disparaît de l'onglet « Rejointes ». */
  protected leave() {
    this.leaving.set(true);
    this.errorMessage.set(null);
    this.alertService.leave(this.alert().id).subscribe({
      error: (err: unknown) => {
        this.leaving.set(false);
        const apiMessage = err instanceof HttpErrorResponse ? err.error?.error : null;
        this.errorMessage.set(apiMessage ?? 'Impossible de quitter le groupe pour le moment.');
      },
    });
  }
}
