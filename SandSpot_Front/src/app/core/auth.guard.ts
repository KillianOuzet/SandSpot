import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth';

/**
 * Protège les pages réservées aux inscrits (ex. Profil) : un visiteur est renvoyé
 * vers la carte et la modale de connexion s'ouvre.
 * C'est un confort d'interface : la vraie protection reste l'[Authorize] de l'API.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isLoggedIn()) return true;

  auth.openLoginModal();
  return inject(Router).createUrlTree(['/']);
};
