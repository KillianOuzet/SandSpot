/**
 * Protection de la position de l'utilisateur (donnée personnelle).
 *
 * Règle : la position exacte ne quitte jamais le navigateur. Tout ce qui est
 * destiné au serveur (critères de recherche des alertes) passe par `coarsen()`.
 * Les coordonnées exactes ne servent qu'à l'affichage local (point bleu, cercle).
 */

/**
 * 2 décimales ≈ 1,1 km en latitude (≈ 0,8 km en longitude en France) :
 * largement assez pour un rayon de 5 à 50 km, trop imprécis pour situer un domicile.
 */
export const SHARED_COORD_DECIMALS = 2;

export interface CoarsePoint {
  lat: number;
  lng: number;
}

/** Arrondit un point GPS avant tout envoi hors du navigateur. */
export function coarsen(lat: number, lng: number): CoarsePoint {
  const factor = 10 ** SHARED_COORD_DECIMALS;
  return {
    lat: Math.round(lat * factor) / factor,
    lng: Math.round(lng * factor) / factor,
  };
}
