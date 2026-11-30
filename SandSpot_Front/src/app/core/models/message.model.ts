/** Message du chat d'une alerte (MessageDto), avec la date convertie en `Date`. */
export interface ChatMessage {
  id: number;
  alertId: number;
  content: string;
  sentAt: Date;
  senderUsername: string;
  isMine: boolean;
}

export type ChatMessageJson = Omit<ChatMessage, 'sentAt'> & { sentAt: string };

/** Mêmes valeurs que ChatService côté back. */
export const MESSAGE_MAX_LENGTH = 1000;
export const HISTORY_PAGE_SIZE = 50;
