/**
 * Alerte telle que renvoyée par l'API (AlertDto), avec la date convertie en `Date`.
 * La position est celle de la ZONE (donnée publique), jamais celle de l'organisateur.
 */
export interface Alert {
  id: number;
  dateTime: Date;
  description: string | null;
  maxPlayers: number;
  ball: boolean; // un ballon est fourni
  net: boolean; // un filet est fourni (sur place ou apporté par un joueur)

  zoneId: number;
  zoneName: string;
  zoneAddress: string;
  zoneCity: string;
  zonePostalCode: string;
  latitude: number;
  longitude: number;

  levelId: number;
  levelName: string;

  creatorUsername: string | null; // null si l'organisateur a supprimé son compte
  players: number; // nombre d'inscrits (table `join`, organisateur compris)

  // Relatif à l'utilisateur connecté (false pour un visiteur)
  isCreator: boolean;
  hasJoined: boolean;
  canEdit: boolean; // organisateur ou admin, calculé par le serveur

  // Inscrits : seulement dans le détail d'une alerte (absent ou null dans les listes)
  participants?: AlertPlayer[] | null;
}

/** Joueur inscrit : seulement son pseudo. */
export interface AlertPlayer {
  username: string;
  isCreator: boolean;
}

/** Alerte au format JSON (la date arrive en chaîne ISO 8601). */
export type AlertJson = Omit<Alert, 'dateTime'> & { dateTime: string };

/** Corps de POST /api/alerts. */
export interface CreateAlertPayload {
  zoneId: number;
  dateTime: string; // ISO 8601 avec fuseau
  levelId: number;
  maxPlayers: number;
  ball: boolean;
  net: boolean;
  description: string | null;
}

/** Corps de PUT /api/alerts/{id} : le lieu et la date ne sont pas modifiables. */
export type UpdateAlertPayload = Omit<CreateAlertPayload, 'zoneId' | 'dateTime'>;

/** Niveaux tels que définis dans la table `level` (create.sql). */
export const LEVELS = [
  { id: 1, name: 'Débutant' },
  { id: 2, name: 'Intermédiaire' },
  { id: 3, name: 'Avancé' },
  { id: 4, name: 'Tous niveaux' },
] as const;

export const ALL_LEVELS_ID = 4;

/** Mêmes bornes que AlertService côté back (du 1 contre 1 au 6 contre 6). */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
export const DESCRIPTION_MAX_LENGTH = 500;
