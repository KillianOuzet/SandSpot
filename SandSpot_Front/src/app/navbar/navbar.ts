import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth';
import { Auth } from '../auth/auth';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Auth],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css'],
})
export class Navbar {
  authService = inject(AuthService);

  // L'état de la modale vit dans AuthService : une action réservée (ex. « Créer une alerte »)
  // peut aussi l'ouvrir depuis un autre composant
  openAuthModal() {
    this.authService.openLoginModal();
  }

  closeAuthModal() {
    this.authService.closeLoginModal();
  }

  logout() {
    this.authService.logout();
  }
}
