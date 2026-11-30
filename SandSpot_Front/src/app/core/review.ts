import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import {
  Review,
  ReviewJson,
  ReviewPayload,
  ZoneReviews,
  ZoneReviewsJson,
} from './models/review.model';

/**
 * Accès à l'API des avis sur les terrains.
 * Les avis ne sont chargés qu'à l'ouverture du détail d'un terrain, pas avec la carte :
 * la liste des terrains reste légère (éco-conception).
 */
@Injectable({
  providedIn: 'root',
})
export class ReviewService {
  private http = inject(HttpClient);
  private apiUrl = 'https://localhost:7285/api';

  getForZone(zoneId: number): Observable<ZoneReviews> {
    return this.http.get<ZoneReviewsJson>(`${this.apiUrl}/zones/${zoneId}/reviews`).pipe(
      map((json) => ({
        ...json,
        myReview: json.myReview ? toReview(json.myReview) : null,
        reviews: json.reviews.map(toReview),
      })),
    );
  }

  create(zoneId: number, payload: ReviewPayload): Observable<Review> {
    return this.http
      .post<ReviewJson>(`${this.apiUrl}/zones/${zoneId}/reviews`, payload)
      .pipe(map(toReview));
  }

  update(id: number, payload: ReviewPayload): Observable<Review> {
    return this.http.put<ReviewJson>(`${this.apiUrl}/reviews/${id}`, payload).pipe(map(toReview));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/reviews/${id}`);
  }
}

function toReview(json: ReviewJson): Review {
  return {
    ...json,
    createdAt: new Date(json.createdAt),
    updatedAt: json.updatedAt ? new Date(json.updatedAt) : null,
  };
}
