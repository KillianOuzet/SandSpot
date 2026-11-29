import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from '../core/auth';
import { ReviewService } from '../core/review';
import {
  COMMENT_MAX_LENGTH,
  MAX_RATING,
  Review,
  ZoneReviews as ZoneReviewsData,
} from '../core/models/review.model';
import { Stars } from '../stars/stars';

/** Nombre d'avis affichés avant « Voir tous les avis ». */
const PREVIEW_COUNT = 3;

const RATING_LABELS = ['', 'Mauvais', 'Moyen', 'Bien', 'Très bien', 'Excellent'];

/**
 * Avis d'un terrain, à la manière des avis Google : note moyenne, répartition par étoile,
 * liste des avis, et formulaire pour donner (ou modifier) le sien.
 * En mode `compact`, seule la ligne de synthèse est affichée (ex. détail d'une alerte).
 */
@Component({
  imports: [Stars],
  selector: 'app-zone-reviews',
  styleUrl: './zone-reviews.css',
  templateUrl: './zone-reviews.html',
})
export class ZoneReviews {
  private reviewService = inject(ReviewService);
  protected auth = inject(AuthService);

  zoneId = input.required<number>();
  compact = input(false);

  protected readonly data = signal<ZoneReviewsData | null>(null);
  protected readonly loadError = signal(false);
  protected readonly showAll = signal(false);

  // --- Formulaire (création, ou modification de l'avis dont l'id est editingId) ---
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly rating = signal(0);
  protected readonly hoverRating = signal(0);
  protected readonly comment = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<number | null>(null);

  protected readonly starValues = Array.from({ length: MAX_RATING }, (_, i) => i + 1);
  protected readonly commentMaxLength = COMMENT_MAX_LENGTH;
  protected readonly previewCount = PREVIEW_COUNT;

  /** Barres de répartition, de 5 à 1 étoile. */
  protected readonly bars = computed(() => {
    const d = this.data();
    if (!d) return [];
    return [...d.distribution]
      .map((count, i) => ({
        stars: i + 1,
        count,
        percent: d.reviewCount ? (count / d.reviewCount) * 100 : 0,
      }))
      .reverse();
  });

  protected readonly visibleReviews = computed(() => {
    const list = this.data()?.reviews ?? [];
    return this.showAll() ? list : list.slice(0, PREVIEW_COUNT);
  });

  /** Pseudo de l'auteur de l'avis modifié, quand ce n'est pas le sien (cas d'un admin). */
  protected readonly editingOther = computed(() => {
    const id = this.editingId();
    const review = this.data()?.reviews.find((r) => r.id === id);
    return review && !review.isMine ? review.authorUsername : null;
  });

  protected readonly ratingLabel = computed(
    () => RATING_LABELS[this.hoverRating() || this.rating()] ?? '',
  );

  constructor() {
    // Rechargement quand on change de terrain, et à la connexion / déconnexion
    // (isMine et canEdit dépendent de l'utilisateur)
    effect(() => {
      const zoneId = this.zoneId();
      this.auth.isLoggedIn();
      untracked(() => {
        this.closeForm();
        this.showAll.set(false);
        this.load(zoneId);
      });
    });
  }

  private load(zoneId: number) {
    this.reviewService.getForZone(zoneId).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loadError.set(false);
      },
      error: () => this.loadError.set(true),
    });
  }

  protected formatAverage(value: number): string {
    return value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  /** « Aujourd'hui », « Il y a 3 jours », « Il y a 2 mois »… comme sur les avis Google. */
  protected formatAge(review: Review): string {
    const date = review.updatedAt ?? review.createdAt;
    const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
    let age: string;
    if (days < 1) age = "Aujourd'hui";
    else if (days < 2) age = 'Hier';
    else if (days < 7) age = `Il y a ${days} jours`;
    else if (days < 30) age = `Il y a ${Math.floor(days / 7)} semaine${days < 14 ? '' : 's'}`;
    else if (days < 365) age = `Il y a ${Math.floor(days / 30)} mois`;
    else age = `Il y a ${Math.floor(days / 365)} an${days < 730 ? '' : 's'}`;
    return review.updatedAt ? `${age} · modifié` : age;
  }

  protected initial(username: string): string {
    return username.charAt(0).toUpperCase();
  }

  // --- Formulaire ---

  /** Donner son avis : réservé aux inscrits, un visiteur voit la modale de connexion. */
  protected openCreate() {
    if (!this.auth.isLoggedIn()) {
      this.auth.openLoginModal();
      return;
    }
    this.editingId.set(null);
    this.rating.set(0);
    this.comment.set('');
    this.formError.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(review: Review) {
    this.editingId.set(review.id);
    this.rating.set(review.rating);
    this.comment.set(review.comment ?? '');
    this.formError.set(null);
    this.confirmDeleteId.set(null);
    this.formOpen.set(true);
  }

  protected closeForm() {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.hoverRating.set(0);
    this.formError.set(null);
  }

  protected submit() {
    if (this.rating() < 1 || this.saving()) return;
    const payload = { rating: this.rating(), comment: this.comment().trim() || null };
    const id = this.editingId();
    this.run(
      id === null
        ? this.reviewService.create(this.zoneId(), payload)
        : this.reviewService.update(id, payload),
    );
  }

  /** Suppression en deux temps : un premier clic demande confirmation. */
  protected remove(review: Review) {
    if (this.confirmDeleteId() !== review.id) {
      this.confirmDeleteId.set(review.id);
      return;
    }
    this.run(this.reviewService.delete(review.id));
  }

  /**
   * Envoie l'action puis recharge les avis du terrain : la moyenne et la répartition
   * sont recalculées par le serveur, seule source de vérité.
   */
  private run(request$: Observable<unknown>) {
    this.saving.set(true);
    this.formError.set(null);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.confirmDeleteId.set(null);
        this.closeForm();
        this.load(this.zoneId());
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.confirmDeleteId.set(null);
        const apiMessage = err instanceof HttpErrorResponse ? err.error?.error : null;
        this.formError.set(apiMessage ?? 'Une erreur est survenue, réessaie dans un instant.');
      },
    });
  }
}
