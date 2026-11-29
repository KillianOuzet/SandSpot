import { Injectable, WritableSignal, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, tap } from 'rxjs';
import { AuthService } from './auth';
import { Alert, AlertJson, CreateAlertPayload, UpdateAlertPayload } from './models/alert.model';

/**
 * Accès à l'API des alertes et état partagé des listes.
 *
 * Les listes sont gardées dans des signaux : la carte, le panneau et la page « Mes alertes »
 * lisent la même donnée, et une création ou une modification met tout à jour sans recharger la page.
 */
@Injectable({
  providedIn: 'root',
})
export class AlertService {
  private http = inject(HttpClient);
  private apiUrl = 'https://localhost:7285/api/alerts';

  /** Alertes des 7 prochains jours (carte et panneau « Alertes à proximité »). */
  readonly upcoming = signal<Alert[]>([]);

  /** Alertes créées ou rejointes par l'utilisateur connecté. */
  readonly mine = signal<Alert[]>([]);

  /**
   * Dernière alerte modifiée (null = supprimée). Permet à la page de détail de se mettre à jour
   * quand l'alerte est modifiée ou annulée depuis la modale, sans refaire de requête.
   */
  readonly lastChange = signal<{ id: number; alert: Alert | null } | null>(null);

  constructor() {
    const auth = inject(AuthService);

    // À chaque connexion / déconnexion, on recharge les alertes : les champs canEdit,
    // isCreator et hasJoined dépendent de l'utilisateur. « Mes alertes » est vidée à la déconnexion.
    effect(() => {
      const loggedIn = auth.isLoggedIn();
      untracked(() => {
        this.loadUpcoming();
        if (loggedIn) this.loadMine();
        else this.mine.set([]);
      });
    });
  }

  loadUpcoming() {
    this.http
      .get<AlertJson[]>(this.apiUrl)
      .pipe(map((list) => list.map(toAlert)))
      .subscribe({
        next: (alerts) => this.upcoming.set(alerts),
        error: (err) => console.error('Erreur lors de la récupération des alertes', err),
      });
  }

  loadMine() {
    this.http
      .get<AlertJson[]>(`${this.apiUrl}/mine`)
      .pipe(map((list) => list.map(toAlert)))
      .subscribe({
        next: (alerts) => this.mine.set(alerts),
        error: (err) => console.error('Erreur lors de la récupération de mes alertes', err),
      });
  }

  getById(id: number): Observable<Alert> {
    return this.http.get<AlertJson>(`${this.apiUrl}/${id}`).pipe(map(toAlert));
  }

  create(payload: CreateAlertPayload): Observable<Alert> {
    return this.http.post<AlertJson>(this.apiUrl, payload).pipe(
      map(toAlert),
      tap((created) => {
        this.upsert(this.upcoming, created);
        this.upsert(this.mine, created);
      }),
    );
  }

  update(id: number, payload: UpdateAlertPayload): Observable<Alert> {
    return this.http.put<AlertJson>(`${this.apiUrl}/${id}`, payload).pipe(
      map(toAlert),
      tap((updated) => {
        this.replace(this.upcoming, updated);
        this.replace(this.mine, updated);
        this.lastChange.set({ id, alert: updated });
      }),
    );
  }

  /** Rejoindre une alerte : elle apparaît dans « Mes alertes > Rejointes ». */
  join(id: number): Observable<Alert> {
    return this.http.post<AlertJson>(`${this.apiUrl}/${id}/join`, null).pipe(
      map(toAlert),
      tap((joined) => {
        this.replace(this.upcoming, joined);
        this.upsert(this.mine, joined);
        this.lastChange.set({ id, alert: joined });
      }),
    );
  }

  /** Quitter une alerte rejointe. */
  leave(id: number): Observable<Alert> {
    return this.http.delete<AlertJson>(`${this.apiUrl}/${id}/join`).pipe(
      map(toAlert),
      tap((left) => {
        this.replace(this.upcoming, left);
        this.mine.update((list) => list.filter((a) => a.id !== id));
        this.lastChange.set({ id, alert: left });
      }),
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        this.upcoming.update((list) => list.filter((a) => a.id !== id));
        this.mine.update((list) => list.filter((a) => a.id !== id));
        this.lastChange.set({ id, alert: null });
      }),
    );
  }

  // Mise à jour locale des listes avec la réponse du serveur, au lieu de tout recharger :
  // une seule requête par action (éco-conception).
  private upsert(list: WritableSignal<Alert[]>, alert: Alert) {
    list.update((items) =>
      [...items.filter((a) => a.id !== alert.id), alert].sort(
        (a, b) => a.dateTime.getTime() - b.dateTime.getTime(),
      ),
    );
  }

  private replace(list: WritableSignal<Alert[]>, alert: Alert) {
    list.update((items) => items.map((a) => (a.id === alert.id ? alert : a)));
  }
}

function toAlert(json: AlertJson): Alert {
  return { ...json, dateTime: new Date(json.dateTime) };
}
