import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, Subject } from 'rxjs';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { AuthService } from './auth';
import { ChatMessage, ChatMessageJson } from './models/message.model';

const API_ORIGIN = 'https://localhost:7285';

export type ChatStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

/**
 * Chat temps réel des alertes, via SignalR (WebSocket).
 *
 * - L'historique se charge par une requête HTTP classique, les nouveaux messages arrivent
 *   ensuite par le WebSocket : le navigateur n'interroge jamais le serveur en boucle.
 * - Une seule connexion pour tout l'onglet, ouverte tant qu'un utilisateur est connecté :
 *   UnreadService la garde ouverte pour mettre à jour les pastilles « non lu » en direct
 *   (une connexion au repos ne coûte presque rien, contrairement à des requêtes en boucle).
 *   Elle est fermée à la déconnexion.
 * - La bibliothèque SignalR n'est pas dans le premier chargement du site : ce service est
 *   importé à la demande (page de détail, ou UnreadService pour un utilisateur connecté).
 */
@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  /** Messages reçus en temps réel (toutes alertes confondues : filtrer sur alertId). */
  readonly incoming = new Subject<ChatMessage>();

  /** Émis après une reconnexion : les messages envoyés pendant la coupure sont à recharger. */
  readonly reconnected = new Subject<void>();

  readonly status = signal<ChatStatus>('disconnected');

  private connection: HubConnection | null = null;
  private starting: Promise<void> | null = null;
  private users = 0; // nombre de chats affichés qui utilisent la connexion

  constructor() {
    // Déconnexion : on ferme le WebSocket, le token n'est plus valable pour cet utilisateur
    effect(() => {
      if (!this.auth.isLoggedIn()) untracked(() => this.stop());
    });
  }

  /** Un chat s'affiche : ouvre la connexion si besoin. */
  async acquire(): Promise<void> {
    this.users++;
    await this.ensureStarted();
  }

  /** Un chat disparaît : ferme la connexion s'il n'y en a plus d'affiché. */
  release() {
    this.users = Math.max(0, this.users - 1);
    if (this.users === 0) this.stop();
  }

  history(alertId: number, beforeId?: number): Observable<ChatMessage[]> {
    const query = beforeId ? `?beforeId=${beforeId}` : '';
    return this.http
      .get<ChatMessageJson[]>(`${API_ORIGIN}/api/alerts/${alertId}/messages${query}`)
      .pipe(map((list) => list.map(toMessage)));
  }

  /** Envoie un message ; la promesse est rejetée avec le message d'erreur du serveur. */
  async send(alertId: number, content: string): Promise<ChatMessage> {
    await this.ensureStarted();
    try {
      const json = await this.connection!.invoke<ChatMessageJson>('SendMessage', alertId, content);
      return toMessage(json);
    } catch (err) {
      throw new Error(serverMessage(err));
    }
  }

  private ensureStarted(): Promise<void> {
    if (this.connection?.state === HubConnectionState.Connected) return Promise.resolve();
    if (this.starting) return this.starting;

    if (!this.connection) this.connection = this.build();
    this.status.set('connecting');
    this.starting = this.connection
      .start()
      .then(() => this.status.set('connected'))
      .catch((err) => {
        this.status.set('disconnected');
        throw err;
      })
      .finally(() => (this.starting = null));
    return this.starting;
  }

  private build(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_ORIGIN}/hubs/chat`, {
        // Lu à chaque (re)connexion : un nouveau token après reconnexion est bien pris en compte
        accessTokenFactory: () => this.auth.token() ?? '',
      })
      .withAutomaticReconnect() // nouvelles tentatives à 0, 2, 10 et 30 s
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('ReceiveMessage', (json: ChatMessageJson) => this.incoming.next(toMessage(json)));
    connection.onreconnecting(() => this.status.set('reconnecting'));
    connection.onreconnected(() => {
      this.status.set('connected');
      this.reconnected.next();
    });
    connection.onclose(() => this.status.set('disconnected'));
    return connection;
  }

  private stop() {
    const connection = this.connection;
    this.connection = null;
    this.starting = null;
    this.status.set('disconnected');
    connection?.stop();
  }
}

function toMessage(json: ChatMessageJson): ChatMessage {
  return { ...json, sentAt: new Date(json.sentAt) };
}

/** Le serveur renvoie « HubException: <message> » : on ne garde que le message. */
function serverMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  const match = raw.match(/HubException: (.*)$/);
  return match ? match[1] : "Le message n'a pas pu être envoyé, réessaie dans un instant.";
}
