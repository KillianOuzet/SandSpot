import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { authInterceptor } from './core/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding : le paramètre :id de l'URL arrive dans un input() du composant
    provideRouter(routes, withComponentInputBinding()),
    // L'intercepteur ajoute le JWT aux appels vers l'API
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
