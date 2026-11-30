# ADR-0009 — Une alerte est rattachée à un terrain, et la table `join` fait foi pour les joueurs

- **Statut** : Accepté
- **Date** : 2026-11-29
- **Issue / PR** : #10 (#38)

## Contexte

Une **alerte** est un appel à venir jouer : un terrain, une date et une heure, un niveau, un
nombre de places, et l'indication « j'apporte le ballon / le filet ». Le PDF de conception
prévoyait un « LIKE » sur les alertes. En pratique, ce qu'on veut savoir, c'est **qui vient
jouer**, pour compter les places et décider qui a accès au chat.

## Décision

- Une alerte référence une **`zone`** (terrain public) et un **`level`**, jamais une position
  libre ([ADR-0008](0008-protection-de-la-position-utilisateur.md)).
- La table **`join`** (clé primaire `user_id, alert_id`) remplace le « LIKE ». Elle est **la
  seule source** pour :
  - compter les joueurs (l'organisateur y est ajouté comme premier inscrit à la création) ;
  - savoir qui accède au chat ([ADR-0015](0015-chat-temps-reel-signalr.md)) ;
  - suivre les messages non lus ([ADR-0016](0016-messages-non-lus.md)).
- Règles métier, dans `AlertService` :
  - entre 2 et 12 places (du 1 contre 1 au 6 contre 6), une date dans le futur, une note de
    500 caractères au plus ;
  - le **terrain et la date ne sont pas modifiables** après création, puisque les inscrits se
    sont engagés sur ce créneau. On ne peut pas non plus passer sous le nombre d'inscrits ;
  - l'organisateur ne peut pas quitter son alerte, il l'annule ;
  - modification et suppression : **organisateur ou admin**. Le droit `canEdit` est calculé par le
    serveur et renvoyé au front, qui ne fait qu'afficher ou masquer les boutons.
- La carte ne reçoit que les alertes des **7 prochains jours** : une partie de beach se prévoit
  rarement plus tôt, et la réponse reste légère.
- Les listes sont construites par **projection SQL** (`Select` vers le DTO) : une seule requête
  avec les jointures et un `COUNT` sur `join`, sans le problème N+1.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Un compteur `players` dans `alert` | Donnée dupliquée qui peut diverger de la réalité. Le `COUNT` sur `join` est toujours juste. |
| Garder un « LIKE » (intérêt) séparé de la participation | Deux notions proches qui embrouillent l'utilisateur. Seule la participation sert au métier. |
| Une alerte placée librement sur la carte | Exposerait potentiellement la position de l'organisateur, et la donnée ne serait plus reliée à l'Open Data. |

## Conséquences

- **Positives** : l'Open Data (terrains) est la colonne vertébrale du modèle, et les données des
  utilisateurs s'y rattachent. Une seule table répond à « qui joue ? », « qui peut lire le
  chat ? » et « qui a des messages non lus ? ».
- **Négatives / limites** : le filtre « 7 jours » est fixe, et une alerte terminée reste en base
  (aucun nettoyage automatique pour l'instant).

## Pour la soutenance

- Pas de compteur dupliqué : le nombre de joueurs est toujours calculé à partir de `join`, ce qui
  garde les données cohérentes.
- Les droits sont décidés par le serveur. Le front n'est pas une barrière de sécurité.

## Dans le code

- `SandSpot_Back/Application/Services/AlertService.cs`
- `SandSpot_Back/Infrastructure/Repositories/AlertRepository.cs` (`ToDto`, projection)
