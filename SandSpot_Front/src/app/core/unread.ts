import { Injectable, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { AuthService } from './auth';
import type { ChatService } from './chat';
import { UnreadAlert, UnreadAlertJson } from './models/unread.model';

const API_URL = 'https://localhost:7285/api/alerts';

/**
 * Messages non lus des chats d'alertes : point rouge sur la cloche, sur « Mes alertes »
 * et sur les cartes d'alertes. Pas de notification par email ni du navigateur.
 *
 * - Le serveur est la source de vérité (colonne join.last_read_message_id) : l'état « lu »
 *   suit le compte, pas le navigateur, et disparaît si le joueur quitte l'alerte.
 * - Mise à jour en direct par la connexion SignalR du chat, déjà utilisée pour pousser les
 *   messages : aucune requête en boucle. On ne recharge la liste qu'à la connexion, après
 *   une coupure, ou pour une alerte qu'on ne connaissait pas encore.
 * - La bibliothèque SignalR est chargée à la demande (import dynamique), seulement pour un
 *   utilisateur connecté : un visiteur ne la télécharge jamais (éco-conception).
 */
@Injectable({
  providedIn: 'root',
})
export class UnreadService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private injector = inject(Injector);

  private readonly byAlert = signal<ReadonlyMap<number, UnreadAlert>>(new Map());

  /** Alertes avec des messages non lus, les plus récentes d'abord. */
  readonly alerts = computed(() =>
    [...this.byAlert().values()].sort(
      (a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime(),
    ),
  );

  readonly total = computed(() => this.alerts().reduce((sum, a) => sum + a.unreadCount, 0));

  /** Chat actuellement affiché : ses messages sont lus au fur et à mesure. */
  private openAlertId: number | null = null;

  private chat: ChatService | null = null;
  private live: Subscription | null = null;
  private session = 0; // évite qu'une connexion lente d'une session précédente s'installe

  constructor() {
    effect(() => {
      const loggedIn = this.auth.isLoggedIn();
      untracked(() => (loggedIn ? this.start() : this.stop()));
    });
  }

  /** Nombre de messages non lus d'une alerte (0 si aucun). */
  countFor(alertId: number): number {
    return this.byAlert().get(alertId)?.unreadCount ?? 0;
  }

  /** Le chat d'une alerte s'affiche : tout est lu. */
  openChat(alertId: number) {
    this.openAlertId = alertId;
    this.markRead(alertId);
  }

  closeChat(alertId: number) {
    if (this.openAlertId === alertId) this.openAlertId = null;
  }

  /** Marque l'alerte comme lue : tout de suite à l'écran, puis côté serveur. */
  markRead(alertId: number) {
    this.remove(alertId);
    this.http.put<void>(`${API_URL}/${alertId}/read`, null).subscribe({ error: () => {} });
  }

  /** Recharge la liste depuis le serveur. */
  refresh() {
    if (!this.auth.isLoggedIn()) return;
    this.http.get<UnreadAlertJson[]>(`${API_URL}/unread`).subscribe({
      next: (list) => {
        const map = new Map<number, UnreadAlert>();
        for (const json of list) {
          // Le chat ouvert est lu : on ne l'affiche pas comme non lu
          if (json.alertId !== this.openAlertId) map.set(json.alertId, toUnread(json));
        }
        this.byAlert.set(map);
      },
      error: () => {},
    });
  }

  private async start() {
    const session = ++this.session;
    this.refresh();

    // Chargement à la demande de SignalR, puis ouverture de la connexion pour toute la session
    const { ChatService } = await import('./chat');
    if (session !== this.session) return;

    const chat = this.injector.get(ChatService);
    this.chat = chat;
    this.live = chat.incoming.subscribe((m) => {
      if (m.isMine) return;
      if (m.alertId === this.openAlertId) this.markRead(m.alertId);
      else this.increment(m.alertId, m.sentAt);
    });
    // Après une coupure, des messages ont pu arriver sans nous : on recompte
    this.live.add(chat.reconnected.subscribe(() => this.refresh()));
    chat.acquire().catch(() => {});
  }

  private stop() {
    this.session++;
    this.live?.unsubscribe();
    this.live = null;
    this.chat?.release();
    this.chat = null;
    this.openAlertId = null;
    this.byAlert.set(new Map());
  }

  private increment(alertId: number, sentAt: Date) {
    const current = this.byAlert().get(alertId);
    if (!current) {
      // Alerte pas encore dans la liste : il nous manque son terrain et sa date
      this.refresh();
      return;
    }
    const next = new Map(this.byAlert());
    next.set(alertId, { ...current, unreadCount: current.unreadCount + 1, lastMessageAt: sentAt });
    this.byAlert.set(next);
  }

  private remove(alertId: number) {
    if (!this.byAlert().has(alertId)) return;
    const next = new Map(this.byAlert());
    next.delete(alertId);
    this.byAlert.set(next);
  }
}

function toUnread(json: UnreadAlertJson): UnreadAlert {
  return {
    ...json,
    alertDateTime: new Date(json.alertDateTime),
    lastMessageAt: new Date(json.lastMessageAt),
  };
}
