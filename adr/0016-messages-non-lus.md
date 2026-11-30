# ADR-0016 — Messages non lus : un repère dans `join` et des points rouges mis à jour en direct

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #21 (#43)

## Contexte

Avec le chat ([ADR-0015](0015-chat-temps-reel-signalr.md)), un joueur doit savoir qu'on lui a
écrit sans ouvrir chaque alerte. Nous avons choisi de **ne pas envoyer de notifications par email
ni du navigateur**. Il fallait seulement des **repères visuels dans l'interface** : un point rouge
sur la cloche, sur « Mes alertes » et sur les cartes d'alertes concernées.

## Décision

- **Côté données** : une colonne `join.last_read_message_id` (le dernier message lu par ce joueur
  dans cette alerte). Les messages non lus sont ceux qui ont un id plus grand et qui viennent d'un
  **autre** joueur. Pas de clé étrangère : c'est un simple repère.
  - En rejoignant une alerte, le repère est placé sur le dernier message : le nouveau joueur voit
    l'historique, mais n'est pas notifié pour ce qui a été écrit avant son arrivée.
  - Quitter l'alerte supprime la ligne `join`, et donc ses non-lus. Il n'y a rien à nettoyer.
- **Côté API** :
  - `GET /api/alerts/unread` : une **seule requête SQL** (clé primaire de `join` puis `COUNT` et
    `MAX` sur l'index `idx_message_alert`) ;
  - `PUT /api/alerts/{id}/read` : c'est **le serveur** qui fixe le repère sur le dernier message
    en base, le front n'envoie pas d'id.
- **Côté front** (`UnreadService`) :
  - la liste est chargée une fois à la connexion, puis mise à jour **en direct** par la connexion
    SignalR du chat, qui reste ouverte tant que l'utilisateur est connecté (le serveur poussait
    déjà chaque message à tous les inscrits) ;
  - la liste est rechargée seulement après une coupure, ou pour une alerte qu'on ne connaissait pas ;
  - le chat ouvert est marqué lu à l'ouverture et au fil des messages reçus ;
  - SignalR est chargé par **`import()` dynamique**, seulement pour un utilisateur connecté.
    Le premier chargement n'augmente que d'environ 1,3 kB compressé.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Table `notification`, une ligne par message et par destinataire | Beaucoup d'écritures (N lignes par message) pour une information qu'un repère par inscription suffit à calculer. |
| État « lu » dans le `localStorage` | Lié au navigateur et non au compte : il serait faux sur un autre appareil ou dans une fenêtre privée. |
| Interroger `/unread` toutes les 30 s | Des requêtes en continu pour rien, alors que le WebSocket est déjà là. |
| Notifications par email ou du navigateur (*Web Push*) | Écartées par choix produit : il faut un consentement, un service d'envoi et un *service worker*, pour peu de valeur dans notre usage. |

## Conséquences

- **Positives** : aucun trafic quand rien ne se passe, l'état est juste sur tous les appareils,
  le schéma ne change que d'une colonne, et un visiteur ne télécharge jamais SignalR.
- **Négatives / limites** : une connexion WebSocket reste ouverte pour chaque utilisateur
  connecté (au repos, elle ne coûte presque rien). Seuls les messages sont notifiés, pas d'autres
  évènements (un nouveau joueur dans mon alerte, une alerte modifiée). Il faudrait alors une
  vraie table d'évènements.

## Pour la soutenance

- Une seule colonne, dans la table qui représente déjà l'appartenance à une alerte : le
  modèle reste simple et cohérent.
- On réutilise le push SignalR au lieu d'ajouter des requêtes en boucle.

## Dans le code

- `SandSpot_Back/create.sql` (`join.last_read_message_id`), `SandSpot_Back/patches/004_unread_messages.sql`
- `SandSpot_Back/Application/Services/ChatService.cs` (`GetUnreadAsync`, `MarkReadAsync`)
- `SandSpot_Back/Infrastructure/Repositories/MessageRepository.cs` (`GetUnreadAsync`)
- `SandSpot_Front/src/app/core/unread.ts`, `SandSpot_Front/src/app/navbar/`, `SandSpot_Front/src/app/alert-card/`
