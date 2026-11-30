/** Avis d'un utilisateur sur un terrain (ReviewDto), avec les dates converties en `Date`. */
export interface Review {
  id: number;
  zoneId: number;
  rating: number; // 1 à 5
  comment: string | null;
  createdAt: Date;
  updatedAt: Date | null; // null tant que l'avis n'a pas été modifié
  authorUsername: string;
  isMine: boolean;
  canEdit: boolean; // auteur ou admin, calculé par le serveur
}

export type ReviewJson = Omit<Review, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string | null;
};

/** Avis d'un terrain et leur synthèse (ZoneReviewsDto). */
export interface ZoneReviews {
  zoneId: number;
  averageRating: number | null; // null s'il n'y a aucun avis
  reviewCount: number;
  distribution: number[]; // index 0 = 1 étoile … index 4 = 5 étoiles
  myReview: Review | null;
  reviews: Review[];
}

export type ZoneReviewsJson = Omit<ZoneReviews, 'myReview' | 'reviews'> & {
  myReview: ReviewJson | null;
  reviews: ReviewJson[];
};

export interface ReviewPayload {
  rating: number;
  comment: string | null;
}

/** Mêmes bornes que ReviewService côté back. */
export const MAX_RATING = 5;
export const COMMENT_MAX_LENGTH = 1000;
