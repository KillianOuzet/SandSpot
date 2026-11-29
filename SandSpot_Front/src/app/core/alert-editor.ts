import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth';
import { Zone } from './zone';
import { Alert } from './models/alert.model';

/** Ce que la modale d'alerte doit afficher. */
export type AlertEditorState =
  | { mode: 'create'; zone: Zone | null } // zone figée (depuis un terrain) ou à choisir (bouton flottant)
  | { mode: 'edit'; alert: Alert };

/**
 * Ouvre la modale de création / modification d'une alerte depuis n'importe quel écran
 * (carte, détail d'un terrain, « Mes alertes »). La modale est posée une seule fois dans App.
 */
@Injectable({
  providedIn: 'root',
})
export class AlertEditorService {
  private auth = inject(AuthService);

  readonly state = signal<AlertEditorState | null>(null);

  /** Créer une alerte est réservé aux inscrits : un visiteur voit la modale de connexion. */
  openCreate(zone: Zone | null = null) {
    if (!this.auth.isLoggedIn()) {
      this.auth.openLoginModal();
      return;
    }
    this.state.set({ mode: 'create', zone });
  }

  openEdit(alert: Alert) {
    if (!alert.canEdit) return; // le serveur vérifie aussi : ceci n'est qu'un confort d'affichage
    this.state.set({ mode: 'edit', alert });
  }

  close() {
    this.state.set(null);
  }
}
