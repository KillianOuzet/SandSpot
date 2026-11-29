/**
 * Alerte affichée dans le panneau « Alertes à proximité ».
 * Reprend les colonnes de la table `alert` (+ le nom et la position de la zone).
 */
export interface NearbyAlert {
  id: number;
  zoneName: string;
  latitude: number;
  longitude: number;
  dateTime: Date;
  players: number; // nombre d'inscrits (table `join`)
  maxPlayers: number;
  ball: boolean; // un ballon est fourni
  net: boolean; // un filet est fourni (sur place ou apporté par un joueur)
  levelId: number;
}

/** Niveaux tels que définis dans la table `level` (create.sql). */
export const LEVELS = [
  { id: 1, name: 'Débutant' },
  { id: 2, name: 'Intermédiaire' },
  { id: 3, name: 'Avancé' },
  { id: 4, name: 'Tous niveaux' },
] as const;

export const ALL_LEVELS_ID = 4;
