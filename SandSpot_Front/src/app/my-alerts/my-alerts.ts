import { Component, computed, inject, signal } from '@angular/core';
import { AlertCard } from '../alert-card/alert-card';
import { AlertService } from '../core/alert';
import { AuthService } from '../core/auth';

@Component({
  imports: [AlertCard],
  selector: 'app-my-alerts',
  styleUrl: './my-alerts.css',
  templateUrl: './my-alerts.html',
})
export class MyAlerts {
  private alertService = inject(AlertService);
  protected auth = inject(AuthService);

  // L'état de l'onglet actif stocké dans un Signal
  activeTab = signal<'created' | 'joined'>('created');

  constructor() {
    // Rechargement à l'arrivée sur la page, pour voir les nouveaux inscrits
    if (this.auth.isLoggedIn()) this.alertService.loadMine();
  }

  /**
   * Alertes de l'onglet actif : à venir d'abord (la plus proche en tête), puis les terminées
   * (la plus récente en tête).
   */
  filteredAlerts = computed(() => {
    const isCreated = this.activeTab() === 'created';
    const now = Date.now();
    const list = this.alertService.mine().filter((a) => a.isCreator === isCreated);
    const upcoming = list
      .filter((a) => a.dateTime.getTime() > now)
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
    const past = list
      .filter((a) => a.dateTime.getTime() <= now)
      .sort((a, b) => b.dateTime.getTime() - a.dateTime.getTime());
    return [...upcoming, ...past];
  });

  // Méthode pour changer la valeur du signal
  setTab(tab: 'created' | 'joined') {
    this.activeTab.set(tab);
  }
}
