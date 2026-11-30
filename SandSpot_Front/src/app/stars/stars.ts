import { Component, computed, input } from '@angular/core';
import { MAX_RATING } from '../core/models/review.model';

/**
 * Affichage d'une note en étoiles. Les étoiles pleines sont superposées aux étoiles vides
 * et coupées à la bonne largeur : une moyenne de 4,2 remplit 84 % des étoiles.
 */
@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" role="img" [attr.aria-label]="label()" [style.font-size.px]="size()">
      <span class="empty" aria-hidden="true">★★★★★</span>
      <span class="full" aria-hidden="true" [style.width.%]="percent()">★★★★★</span>
    </span>
  `,
  styles: `
    .stars {
      position: relative;
      display: inline-block;
      line-height: 1;
      letter-spacing: 1px;
      white-space: nowrap;
    }
    .empty {
      color: #e8e1d3; /* sable très clair, assorti à la charte */
    }
    .full {
      position: absolute;
      inset: 0 auto 0 0;
      overflow: hidden;
      color: var(--accent);
    }
  `,
})
export class Stars {
  rating = input.required<number>();
  size = input(14);

  protected readonly percent = computed(
    () => (Math.max(0, Math.min(MAX_RATING, this.rating())) / MAX_RATING) * 100,
  );

  protected readonly label = computed(
    () => `${this.rating().toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur 5`,
  );
}
