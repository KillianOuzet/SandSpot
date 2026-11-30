import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth';
import { Auth } from '../auth/auth';
import { Zone, ZoneService } from '../core/zone';
import { MapStateService } from '../core/map-state';
import { MIN_QUERY_LENGTH, searchZones } from '../core/zone-search';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Auth],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.css'],
  host: {
    // Fermeture du menu du compte : clic en dehors ou touche Échap
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu(); closeSearch()',
  },
})
export class Navbar {
  authService = inject(AuthService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);
  private zoneService = inject(ZoneService);
  private mapState = inject(MapStateService);

  /** Menu du compte (Profil, Se déconnecter) ouvert au clic sur l'avatar. */
  readonly menuOpen = signal(false);

  // --- Recherche de terrain ---
  readonly query = signal('');
  readonly activeIndex = signal(0);
  private readonly dropdownOpen = signal(false);

  /** Résultats calculés à chaque lettre, sur les terrains déjà chargés pour la carte. */
  readonly results = computed(() => searchZones(this.zoneService.zones(), this.query()));

  /** La liste s'ouvre dès 2 lettres (avec « Aucun résultat » si besoin). */
  readonly searchOpen = computed(
    () => this.dropdownOpen() && this.query().trim().length >= MIN_QUERY_LENGTH,
  );

  onQueryInput(value: string) {
    this.query.set(value);
    this.activeIndex.set(0);
    this.dropdownOpen.set(true);
  }

  onSearchFocus() {
    this.dropdownOpen.set(true);
    // Depuis une autre page que la carte, les terrains ne sont pas encore chargés
    if (this.zoneService.zones().length === 0) this.zoneService.fetchZones().subscribe();
  }

  onSearchKeydown(event: KeyboardEvent) {
    const count = this.results().length;
    if (event.key === 'ArrowDown' && count > 0) {
      event.preventDefault();
      this.dropdownOpen.set(true);
      this.activeIndex.update((i) => (i + 1) % count);
    } else if (event.key === 'ArrowUp' && count > 0) {
      event.preventDefault();
      this.activeIndex.update((i) => (i - 1 + count) % count);
    } else if (event.key === 'Enter' && this.searchOpen() && count > 0) {
      event.preventDefault();
      this.chooseZone(this.results()[this.activeIndex()]);
    }
  }

  /**
   * Même effet qu'un clic sur le pin : le panneau affiche le détail du terrain (infos, avis,
   * alertes) et la carte se centre dessus. Depuis une autre page, on revient d'abord à la carte.
   */
  chooseZone(zone: Zone) {
    this.query.set('');
    this.closeSearch();
    (document.activeElement as HTMLElement | null)?.blur();
    this.mapState.focusZone(zone);
    if (this.router.url !== '/') this.router.navigateByUrl('/');
  }

  closeSearch() {
    this.dropdownOpen.set(false);
  }

  toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  onDocumentClick(event: MouseEvent) {
    const account = this.host.nativeElement.querySelector('.account');
    if (this.menuOpen() && account && !account.contains(event.target as Node)) this.closeMenu();
    const search = this.host.nativeElement.querySelector('.search-box');
    if (search && !search.contains(event.target as Node)) this.closeSearch();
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
