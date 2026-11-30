import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

/*
 * Chargement à la demande (lazy loading) : chaque page est un fichier JavaScript séparé,
 * téléchargé seulement quand on y va. Le premier affichage ne contient que le cœur de
 * l'application (navbar, connexion, routage), et Leaflet n'est chargé qu'avec la carte.
 * On ne précharge pas les autres pages : un visiteur qui reste sur la carte ne télécharge
 * jamais le code de « Mes alertes » (éco-conception).
 */
export const routes: Routes = [
  // La carte (avec Leaflet, la plus grosse bibliothèque du projet)
  { path: '', loadComponent: () => import('./home/home').then((m) => m.Home) },

  // Le path pour mes alertes
  {
    path: 'mes-alertes',
    loadComponent: () => import('./my-alerts/my-alerts').then((m) => m.MyAlerts),
  },

  // Le détail d'une alerte (joueurs, rejoindre, chat)
  {
    path: 'alertes/:id',
    loadComponent: () => import('./alert-detail/alert-detail').then((m) => m.AlertDetail),
  },

  // Le profil de l'utilisateur connecté (réservé aux inscrits)
  {
    path: 'profil',
    canActivate: [authGuard],
    loadComponent: () => import('./profile/profile').then((m) => m.Profile),
  },

  // Règle de sécurité : si l'utilisateur tape n'importe quoi dans l'URL, on le ramène à l'accueil
  { path: '**', redirectTo: '' },
];
