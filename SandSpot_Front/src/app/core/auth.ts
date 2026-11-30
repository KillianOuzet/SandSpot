import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

interface AuthResponse {
  token: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);

  private apiUrl = 'https://localhost:7285/api/auth';

  isLoggedIn = signal<boolean>(this.hasToken());

  /** Pseudo lu dans le JWT (claim « name ») : pas d'appel à l'API pour afficher l'avatar. */
  readonly username = signal<string | null>(readUsername(localStorage.getItem('token')));

  /** Initiales de l'avatar (ex. « Julie Dubois » → « JD »). */
  readonly initials = computed(() => toInitials(this.username()));

  /**
   * Modale de connexion, ouverte depuis la navbar ou par une action réservée aux inscrits
   * (ex. « Créer une alerte » en tant que visiteur).
   */
  readonly loginModalOpen = signal(false);

  // Vérifie la présence du JWT dans le stockage local
  private hasToken(): boolean {
    return !!localStorage.getItem('token');
  }

  /** JWT courant, lu par l'intercepteur HTTP. */
  token(): string | null {
    return localStorage.getItem('token');
  }

  openLoginModal() {
    this.loginModalOpen.set(true);
  }

  closeLoginModal() {
    this.loginModalOpen.set(false);
  }

  // Appel HTTP pour l'inscription
  register(username: string, email: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, { username, email, password })
      .pipe(
        // "tap" permet d'exécuter une action secondaire (sauvegarder le token) quand la requête réussit
        tap((response) => this.handleAuthSuccess(response.token)),
      );
  }

  // Appel HTTP pour la connexion
  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, { email, password })
      .pipe(tap((response) => this.handleAuthSuccess(response.token)));
  }

  // Méthode utilitaire appelée après un succès
  private handleAuthSuccess(token: string) {
    this.setToken(token);
  }

  /**
   * Enregistre un nouveau JWT : après la connexion, et après une modification du profil
   * (l'API renvoie un nouveau token, car l'email et le pseudo qu'il contient ont pu changer).
   */
  setToken(token: string) {
    localStorage.setItem('token', token); // On sauvegarde le JWT
    this.username.set(readUsername(token));
    this.isLoggedIn.set(true);
  }

  // Déconnexion
  logout() {
    localStorage.removeItem('token');
    this.username.set(null);
    this.isLoggedIn.set(false);
  }
}

/**
 * Lit le pseudo dans la partie « payload » du JWT (base64url).
 * On ne vérifie pas la signature : c'est le rôle du serveur. Ici, c'est seulement de l'affichage.
 */
function readUsername(token: string | null): string | null {
  if (!token) return null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    // Décodage UTF-8 : un pseudo peut contenir des accents
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return typeof payload.name === 'string' ? payload.name : null;
  } catch {
    return null;
  }
}

function toInitials(username: string | null): string {
  if (!username) return '?';
  const words = username
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : username.trim().slice(0, 2);
  return letters.toUpperCase();
}
