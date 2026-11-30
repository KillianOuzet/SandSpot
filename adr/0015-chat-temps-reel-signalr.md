# ADR-0015 — Chat des alertes en temps réel avec SignalR, destinataires relus en base

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #15 (#41)

## Contexte

Chaque alerte a son chat, réservé aux joueurs inscrits, pour s'organiser (« j'ai le filet »,
« on décale à 16 h »). Les messages doivent apparaître tout de suite chez les autres joueurs.
Un joueur qui quitte l'alerte doit perdre l'accès immédiatement.

## Décision

- **ASP.NET Core SignalR** (WebSocket, avec repli automatique si le WebSocket n'est pas
  disponible) : le serveur **pousse** chaque nouveau message aux membres connectés. Hub
  `ChatHub`, route `/hubs/chat`.
- **Historique par HTTP** (`GET /api/alerts/{id}/messages`), par **pages de 50** (« Voir les
  messages précédents »), lu grâce à l'index `idx_message_alert (alert_id, id)`. Le temps réel ne
  sert qu'aux nouveaux messages.
- **Les destinataires sont relus dans la table `join` à chaque message**, au lieu de garder un
  « groupe SignalR » en mémoire. Un joueur qui quitte l'alerte (ou une alerte supprimée) ne
  reçoit plus rien dès le message suivant, sans état à synchroniser.
- L'appartenance est vérifiée par `ChatService` **à chaque lecture et à chaque envoi**, pas
  seulement à la connexion. Message de 1 000 caractères au plus. Le message n'expose que le
  pseudo de l'auteur (ni email, ni position).
- Côté front, une seule connexion par onglet (`ChatService`), et les messages en double
  (reçus en direct et par l'historique) sont filtrés par leur id. Après une coupure, l'historique
  est rechargé.
- Authentification du WebSocket : le JWT passe dans `access_token`, accepté seulement sur la
  route du hub ([ADR-0007](0007-authentification-jwt-et-bcrypt.md)).

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Interroger le serveur toutes les X secondes (*polling*) | Des milliers de requêtes inutiles quand personne n'écrit (contraire à l'éco-conception), et un délai d'affichage. |
| Groupes SignalR en mémoire (un groupe par alerte) | Il faut les garder synchronisés avec `join` (départ, suppression, reconnexion), et ils sont perdus au redémarrage. |
| WebSocket « brut » | Il faudrait réécrire la reconnexion, le repli et le format des messages, que SignalR fournit. |
| Service tiers (Firebase, Pusher) | Les messages des utilisateurs passeraient chez un tiers. Nous voulons garder la maîtrise de ces données (RGPD). |

## Conséquences

- **Positives** : aucun trafic quand personne n'écrit, des droits toujours à jour (la base reste
  la seule source de vérité), et le même service métier pour HTTP et WebSocket.
- **Négatives / limites** : une requête `join` de plus par message envoyé (négligeable). Avec
  plusieurs instances de l'API, il faudrait un *backplane* SignalR (Redis) pour diffuser entre
  serveurs. Il n'y a pas de modération ni de suppression de message.

## Pour la soutenance

- Le serveur pousse les messages au lieu d'être interrogé en boucle : c'est plus réactif et
  plus sobre.
- La base est la seule source de vérité pour savoir qui peut lire un chat. Aucune liste n'est
  gardée en mémoire et ne risque de diverger.

## Dans le code

- `SandSpot_Back/API/Hubs/ChatHub.cs`, `SandSpot_Back/API/Controllers/MessagesController.cs`
- `SandSpot_Back/Application/Services/ChatService.cs`, `SandSpot_Back/Infrastructure/Repositories/MessageRepository.cs`
- `SandSpot_Front/src/app/core/chat.ts`, `SandSpot_Front/src/app/alert-chat/`
