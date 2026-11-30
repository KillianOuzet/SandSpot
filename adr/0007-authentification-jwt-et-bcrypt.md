# ADR-0007 — Authentification sans état par JWT, mots de passe hachés avec BCrypt

- **Statut** : Accepté
- **Date** : 2026-10-06
- **Issue / PR** : #2 (#31), complété par #3 (#42) et #15 (#41)

## Contexte

L'application distingue trois profils : le **visiteur** (consulter la carte, les alertes et les
avis), le **joueur inscrit** (créer et rejoindre une alerte, chatter, donner un avis) et
l'**admin** (gérer les terrains, supprimer les avis et les alertes). Le front Angular et l'API sont
deux applications séparées (ports 4200 et 7285).

## Décision

- À la connexion ou à l'inscription, l'API renvoie un **JWT signé** (HMAC-SHA256, issuer
  `SandSpotApi`, audience `SandSpotApp`, **durée 2 h**). Il contient l'id (`sub`), l'email, le
  pseudo (`name`) et le rôle (`ClaimTypes.Role` : `Admin` ou `Joueur`).
- La clé de signature n'est pas dans le dépôt. Elle est lue dans `Jwt:Secret` (user-secrets en
  développement, variable d'environnement en production).
- Les mots de passe sont stockés **hachés avec BCrypt** (facteur de coût 11, sel inclus). En cas
  d'échec de connexion, le message ne dit pas si c'est l'email ou le mot de passe qui est faux.
- Le front garde le token dans le `localStorage`. Un **intercepteur HTTP** l'ajoute seulement aux
  appels vers **notre** API, jamais vers un service tiers, et déconnecte l'utilisateur si l'API
  répond 401.
- Côté API, `[Authorize]` protège les routes réservées, et les droits fins (organisateur ou admin)
  sont vérifiés dans les services ([ADR-0002](0002-architecture-en-couches-de-l-api.md)).
- Pour le WebSocket du chat, le navigateur ne peut pas envoyer d'en-tête `Authorization` : le
  token est accepté dans le paramètre `access_token`, **uniquement sur la route du hub**.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Session côté serveur + cookie | Il faut stocker les sessions, gérer le CSRF et configurer des cookies entre deux origines. Le JWT est plus simple pour une API séparée du front. |
| Token dans un cookie `HttpOnly` | Plus résistant au vol par XSS, mais il faut une protection CSRF et la configuration est plus lourde. C'est l'évolution à envisager pour une mise en production. |
| ASP.NET Identity | Très complet (confirmation d'email, 2FA…) mais lourd, et il impose son propre schéma de tables alors que le nôtre est écrit à la main ([ADR-0004](0004-schema-gere-par-create-sql-et-patches.md)). |
| Hachage SHA-256 « maison » | Trop rapide à calculer, donc vulnérable à la force brute. BCrypt est volontairement lent et salé. |

## Conséquences

- **Positives** : l'API ne garde pas de sessions, le rôle est lu directement dans le token, et le
  pseudo dans le token permet d'afficher l'avatar sans requête de plus.
- **Négatives / limites** :
  - un token reste valable jusqu'à son expiration, même après une déconnexion ou une suppression de
    compte (au plus 2 h). La durée courte limite ce risque ;
  - le `localStorage` est lisible par un script injecté (XSS). Angular échappe les templates par
    défaut, ce qui réduit fortement ce risque, mais un cookie `HttpOnly` serait plus sûr ;
  - pas de « mot de passe oublié » (le lien est affiché mais pas branché).

## Pour la soutenance

- L'API est sans état, la clé ne se trouve pas dans le dépôt, le token est limité à 2 h et les
  mots de passe sont hachés avec BCrypt.
- Le token n'est jamais envoyé à un service tiers (Open-Meteo, tuiles OSM), grâce à l'intercepteur.

## Dans le code

- `SandSpot_Back/Infrastructure/Authentication/JwtProvider.cs`, `PasswordHasher.cs`
- `SandSpot_Back/API/Program.cs` (validation du JWT, `access_token` pour le hub)
- `SandSpot_Front/src/app/core/auth.ts`, `core/auth.interceptor.ts`, `core/auth.guard.ts`
