import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { AuthService } from '../core/auth';
import { ChatService } from '../core/chat';
import { UnreadService } from '../core/unread';
import { formatHour } from '../core/alert-format';
import { ChatMessage, HISTORY_PAGE_SIZE, MESSAGE_MAX_LENGTH } from '../core/models/message.model';

/** Ligne affichée : un message, ou un séparateur de jour (« Aujourd'hui », « Hier »…). */
type ChatRow =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'message'; key: string; message: ChatMessage; showAuthor: boolean };

/**
 * Chat d'une alerte (maquette, écran 6), réservé aux joueurs inscrits.
 * Le serveur vérifie aussi l'inscription à chaque lecture et à chaque envoi.
 */
@Component({
  selector: 'app-alert-chat',
  styleUrl: './alert-chat.css',
  templateUrl: './alert-chat.html',
})
export class AlertChat {
  private chat = inject(ChatService);
  private unread = inject(UnreadService);
  protected auth = inject(AuthService);

  alertId = input.required<number>();
  /** Le joueur a rejoint l'alerte (seul cas où le chat est accessible). */
  member = input.required<boolean>();

  private scroller = viewChild<ElementRef<HTMLDivElement>>('scroller');

  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly hasOlder = signal(false);
  protected readonly loadingOlder = signal(false);
  protected readonly draft = signal('');
  protected readonly sending = signal(false);
  protected readonly sendError = signal<string | null>(null);
  protected readonly status = this.chat.status;
  protected readonly maxLength = MESSAGE_MAX_LENGTH;

  protected readonly canSend = computed(
    () => this.draft().trim().length > 0 && !this.sending() && this.status() === 'connected',
  );

  /** Messages regroupés par jour ; le pseudo n'est rappelé qu'au changement d'auteur. */
  protected readonly rows = computed<ChatRow[]>(() => {
    const rows: ChatRow[] = [];
    let lastDay = '';
    let lastAuthor = '';
    for (const m of this.messages()) {
      const day = m.sentAt.toDateString();
      if (day !== lastDay) {
        rows.push({ kind: 'day', key: `d-${day}`, label: dayLabel(m.sentAt) });
        lastDay = day;
        lastAuthor = '';
      }
      const author = m.isMine ? '' : m.senderUsername;
      rows.push({
        kind: 'message',
        key: `m-${m.id}`,
        message: m,
        showAuthor: author !== lastAuthor,
      });
      lastAuthor = m.isMine ? '\u0000moi' : author;
    }
    return rows;
  });

  private live: Subscription | null = null;
  private connected = false;
  private openedAlertId: number | null = null;

  constructor() {
    // Le chat s'ouvre quand on est inscrit à l'alerte, se ferme quand on la quitte
    effect(() => {
      const alertId = this.alertId();
      const member = this.member() && this.auth.isLoggedIn();
      untracked(() => (member ? this.open(alertId) : this.close()));
    });

    inject(DestroyRef).onDestroy(() => this.close());
  }

  private open(alertId: number) {
    this.close();
    this.messages.set([]);
    this.loadError.set(null);
    this.sendError.set(null);

    // Les messages en direct sont écoutés avant de charger l'historique,
    // pour ne pas perdre ceux qui arrivent pendant le chargement (les doublons sont filtrés)
    this.live = this.chat.incoming.subscribe((m) => {
      if (m.alertId === this.alertId()) this.add([m]);
    });
    this.live.add(this.chat.reconnected.subscribe(() => this.loadLatest(alertId)));

    // Chat affiché : ses messages sont lus (pastilles et cloche remises à zéro)
    this.openedAlertId = alertId;
    this.unread.openChat(alertId);

    this.connected = true;
    this.chat
      .acquire()
      .catch(() =>
        this.loadError.set('Connexion au chat impossible pour le moment, réessaie plus tard.'),
      );
    this.loadLatest(alertId);
  }

  private close() {
    if (this.openedAlertId !== null) {
      this.unread.closeChat(this.openedAlertId);
      this.openedAlertId = null;
    }
    this.live?.unsubscribe();
    this.live = null;
    if (this.connected) {
      this.connected = false;
      this.chat.release();
    }
  }

  private loadLatest(alertId: number) {
    this.loading.set(true);
    this.chat.history(alertId).subscribe({
      next: (list) => {
        this.loading.set(false);
        this.hasOlder.set(list.length === HISTORY_PAGE_SIZE);
        this.add(list);
        this.scrollToBottom(true);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(apiError(err) ?? 'Impossible de charger les messages.');
      },
    });
  }

  /** « Voir les messages précédents » : page suivante de l'historique, sans perdre sa place. */
  protected loadOlder() {
    const first = this.messages()[0];
    if (!first || this.loadingOlder()) return;
    const el = this.scroller()?.nativeElement;
    const fromBottom = el ? el.scrollHeight - el.scrollTop : 0;

    this.loadingOlder.set(true);
    this.chat.history(this.alertId(), first.id).subscribe({
      next: (list) => {
        this.loadingOlder.set(false);
        this.hasOlder.set(list.length === HISTORY_PAGE_SIZE);
        this.add(list, false);
        // On garde à l'écran le message qu'on lisait
        requestAnimationFrame(() => {
          if (el) el.scrollTop = el.scrollHeight - fromBottom;
        });
      },
      error: () => this.loadingOlder.set(false),
    });
  }

  /** Ajoute des messages en évitant les doublons (même message reçu en direct et par l'historique). */
  private add(list: ChatMessage[], scroll = true) {
    if (list.length === 0) return;
    const nearBottom = this.isNearBottom();
    this.messages.update((current) => {
      const byId = new Map(current.map((m) => [m.id, m]));
      for (const m of list) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => a.id - b.id);
    });
    // On ne fait pas sauter la vue si l'utilisateur relit des messages plus haut
    if (scroll && nearBottom) this.scrollToBottom();
  }

  protected async send() {
    if (!this.canSend()) return;
    const content = this.draft().trim();
    this.sending.set(true);
    this.sendError.set(null);
    try {
      const sent = await this.chat.send(this.alertId(), content);
      this.draft.set('');
      this.add([sent]);
      this.scrollToBottom(true);
    } catch (err) {
      this.sendError.set((err as Error).message);
    } finally {
      this.sending.set(false);
    }
  }

  /** Entrée envoie, Maj + Entrée passe à la ligne. */
  protected onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  protected readonly formatHour = formatHour;

  private isNearBottom(): boolean {
    const el = this.scroller()?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private scrollToBottom(force = false) {
    requestAnimationFrame(() => {
      const el = this.scroller()?.nativeElement;
      if (el && (force || this.isNearBottom())) el.scrollTop = el.scrollHeight;
    });
  }
}

function dayLabel(date: Date): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (date.toDateString() === yesterday.toDateString()) return 'Hier';
  return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function apiError(err: unknown): string | null {
  return err instanceof HttpErrorResponse ? (err.error?.error ?? null) : null;
}
