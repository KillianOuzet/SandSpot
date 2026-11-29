import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth';

const API_ORIGIN = 'https://localhost:7285';

/**
 * Ajoute le JWT aux appels vers NOTRE API uniquement (jamais vers un service tiers,
 * pour ne pas divulguer le token). Si l'API répond 401, le token est expiré ou invalide :
 * on déconnecte l'utilisateur pour que l'interface reste cohérente.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();

  if (!token || !req.url.startsWith(API_ORIGIN)) return next(req);

  const authReq = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        auth.logout();
        auth.openLoginModal();
      }
      return throwError(() => err);
    }),
  );
};
