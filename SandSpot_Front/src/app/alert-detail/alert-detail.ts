import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AlertService } from '../core/alert';
import { AlertEditorService } from '../core/alert-editor';
import { AuthService } from '../core/auth';
import { formatWhen } from '../core/alert-format';
import { Alert } from '../core/models/alert.model';
import { NetIcon } from '../net-icon/net-icon';
import { ZoneWeather } from '../zone-weather/zone-weather';

/** Avis affichés en attendant le ticket « Avis » : données fixes, à remplacer par l'API. */
const PLACEHOLDER_REVIEWS = [
  { author: 'Léa', rating: 5, comment: 'Sable propre et terrain bien abrité du vent.' },
  { author: 'Hugo', rating: 4, comment: 'Filet en bon état, parking juste à côté.' },
];

/**
 * Détail complet d'une alerte (maquette, écran 6) : infos, joueurs inscrits,
 * bouton pour rejoindre / quitter, et emplacement du futur chat temps réel.
 */
@Component({
  imports: [RouterLink, NetIcon, ZoneWeather],
  selector: 'app-alert-detail',
  styleUrl: './alert-detail.css',
  templateUrl: './alert-detail.html',
})
export class AlertDetail {
  private alertService = inject(AlertService);
  private router = inject(Router);
  protected auth = inject(AuthService);
  protected alertEditor = inject(AlertEditorService);

  /** Paramètre :id de l'URL (withComponentInputBinding). */
  id = input.required<string>();

  // TODO (ticket « Avis ») : note moyenne et avis du terrain depuis l'API (table `review`)
  protected readonly reviews = PLACEHOLDER_REVIEWS;
  protected readonly averageRating = 4.2;
  protected readonly reviewCount = 18;

  protected readonly alert = signal<Alert | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly busy = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly when = computed(() => {
    const a = this.alert();
    return a ? formatWhen(a.dateTime) : '';
  });
  protected readonly isPast = computed(() => {
    const a = this.alert();
    return !!a && a.dateTime <= new Date();
  });
  protected readonly isFull = computed(() => {
    const a = this.alert();
    return !!a && a.players >= a.maxPlayers;
  });

  constructor() {
    // Chargement à l'arrivée, quand l'id change, et à la connexion / déconnexion
    // (hasJoined, canEdit et isCreator dépendent de l'utilisateur)
    effect(() => {
      const id = Number(this.id());
      this.auth.isLoggedIn();
      untracked(() => this.load(id));
    });

    // L'alerte a été modifiée ou annulée depuis la modale : on suit le changement
    effect(() => {
      const change = this.alertService.lastChange();
      untracked(() => {
        if (!change || change.id !== this.alert()?.id) return;
        if (change.alert === null) {
          this.router.navigate(['/']);
          return;
        }
        // La réponse de modification contient aussi les inscrits
        this.alert.set(change.alert);
      });
    });
  }

  private load(id: number) {
    if (!Number.isInteger(id)) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.alertService.getById(id).subscribe({
      next: (a) => {
        this.alert.set(a);
        this.notFound.set(false);
        this.loading.set(false);
      },
      error: () => {
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }

  /** « ★★★★☆ » pour une note de 1 à 5. */
  protected stars(rating: number): string {
    const full = Math.round(rating);
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  }

  protected initial(username: string): string {
    return username.charAt(0).toUpperCase();
  }

  /** Rejoindre : réservé aux inscrits, un visiteur voit la modale de connexion. */
  protected join() {
    const a = this.alert();
    if (!a || this.busy()) return;
    if (!this.auth.isLoggedIn()) {
      this.auth.openLoginModal();
      return;
    }
    this.run(this.alertService.join(a.id));
  }

  protected leave() {
    const a = this.alert();
    if (!a || this.busy()) return;
    this.run(this.alertService.leave(a.id));
  }

  private run(request$: ReturnType<AlertService['join']>) {
    this.busy.set(true);
    this.errorMessage.set(null);
    request$.subscribe({
      next: (updated) => {
        this.alert.set(updated);
        this.busy.set(false);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const apiMessage = err instanceof HttpErrorResponse ? err.error?.error : null;
        this.errorMessage.set(apiMessage ?? 'Une erreur est survenue, réessaie dans un instant.');
        // L'alerte a pu changer entre-temps (ex. devenue complète) : on la recharge
        this.load(this.alert()!.id);
      },
    });
  }
}
