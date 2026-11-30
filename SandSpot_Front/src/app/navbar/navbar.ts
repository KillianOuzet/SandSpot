import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth';
import { UnreadService } from '../core/unread';
import { formatWhen } from '../core/alert-format';
import { Auth } from '../auth/auth';

/** Menu ouvert dans la barre : la cloche (messages non lus) ou le compte. */
type NavMenu = 'bell' | 'account' | null;

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Auth],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css'],
  host: {
    // Fermeture des menus : clic en dehors ou touche Échap
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu()',
  },
})
export class Navbar {
  authService = inject(AuthService);
  unread = inject(UnreadService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);

  readonly openMenu = signal<NavMenu>(null);

  protected readonly formatWhen = formatWhen;

  toggleMenu(menu: Exclude<NavMenu, null>) {
    this.openMenu.update((open) => (open === menu ? null : menu));
  }

  closeMenu() {
    this.openMenu.set(null);
  }

  onDocumentClick(event: MouseEvent) {
    const open = this.openMenu();
    if (!open) return;
    const menu = this.host.nativeElement.querySelector(open === 'bell' ? '.notif' : '.account');
    if (menu && !menu.contains(event.target as Node)) this.closeMenu();
  }

  /** Clic sur une notification : ouvre le détail de l'alerte (le chat la marque comme lue). */
  openAlert(alertId: number) {
    this.closeMenu();
    this.router.navigate(['/alertes', alertId]);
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
