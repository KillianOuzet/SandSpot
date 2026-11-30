import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth';
import { Auth } from '../auth/auth';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Auth],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css'],
  host: {
    // Fermeture du menu du compte : clic en dehors ou touche Échap
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu()',
  },
})
export class Navbar {
  authService = inject(AuthService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);

  /** Menu du compte (Profil, Se déconnecter) ouvert au clic sur l'avatar. */
  readonly menuOpen = signal(false);

  toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  onDocumentClick(event: MouseEvent) {
    const account = this.host.nativeElement.querySelector('.account');
    if (this.menuOpen() && account && !account.contains(event.target as Node)) this.closeMenu();
  }

  // L'état de la modale vit dans AuthService : une action réservée (ex. « Créer une alerte »)
  // peut aussi l'ouvrir depuis un autre composant
  openAuthModal() {
    this.authService.openLoginModal();
  }

  closeAuthModal() {
    this.authService.closeLoginModal();
  }

  logout() {
    this.closeMenu();
    this.authService.logout();
    // On quitte les pages réservées aux inscrits (Profil) : retour à la carte
    this.router.navigateByUrl('/');
  }
}
