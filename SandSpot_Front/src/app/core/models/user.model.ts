/** Profil de l'utilisateur connecté (GET /api/users/me). */
export interface UserProfile {
  username: string;
  email: string;
  role: string;
  createdAt: Date;
  alertsCreated: number;
  alertsJoined: number; // alertes rejointes, hors celles qu'il organise
}

/** Réponse brute de l'API : la date arrive en texte ISO 8601. */
export interface UserProfileJson extends Omit<UserProfile, 'createdAt'> {
  createdAt: string;
}

export interface UpdateProfilePayload {
  username: string;
  email: string;
  newPassword: string | null;
  currentPassword: string | null; // obligatoire si l'email ou le mot de passe change
}
