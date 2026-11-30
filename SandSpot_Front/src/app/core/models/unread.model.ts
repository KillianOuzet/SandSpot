/** Alerte rejointe où des messages n'ont pas encore été lus (cloche de la navbar). */
export interface UnreadAlert {
  alertId: number;
  zoneName: string;
  alertDateTime: Date;
  unreadCount: number;
  lastMessageAt: Date;
}

export type UnreadAlertJson = Omit<UnreadAlert, 'alertDateTime' | 'lastMessageAt'> & {
  alertDateTime: string;
  lastMessageAt: string;
};
