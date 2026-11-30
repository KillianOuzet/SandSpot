# SandSpot — Beach Volley Meetup

Projet étudiant en groupe, module **Architecture de l'information**. Le sujet impose d'utiliser de l'**Open Data** : ici, les terrains de beach-volley recensés par le ministère des Sports.
L'application permet de trouver des terrains sur une carte, de lancer une **alerte** (un appel à venir jouer à une date et une heure données), de la rejoindre, d'en discuter dans un chat propre à l'alerte et de noter les terrains.

Rendu et soutenance prévus vers la semaine du 30/11/2026. **Chaque choix de conception doit pouvoir être justifié par de vraies raisons** (éco-conception, performance, cohérence des données…). Quand tu proposes une solution, donne l'argument qui permettra de la défendre à l'oral.

## Règles impératives

- **Ne jamais faire de `git commit` ni de `git push`.** Les commits, les branches et les PR sont faits par l'équipe.
- **Ne jamais lire ni écrire les fichiers `.env`, les user-secrets (`secrets.json`, `dotnet user-secrets`), `appsettings.Development.json` ni aucun fichier de secrets.** Si une valeur secrète manque, demande-la à l'utilisateur ou indique la clé à renseigner.
- Répondre en **français**.

## Organisation de l'équipe

- Les fonctionnalités sont découpées en tickets sur un Kanban (issues GitHub).
- Chaque fonctionnalité a sa propre branche et sa propre PR vers `master`.
- Le nom de la branche se termine par le numéro de l'issue : `Nom_fonctionnalite-<n°issue>`, par exemple `Affichage_terrains-9` ou `Authentification-2`.
- Tes modifications doivent rester limitées au périmètre de la fonctionnalité en cours.

## Architecture

```
SandSpot/
├── SandSpot_Back/    # API .NET 10 (C#), clean architecture
│   ├── Domain/          # Entités (User, Role, Zone, Alert, Level, Join, Message, Review)
│   ├── Application/     # Services métier, DTOs, interfaces (IZoneRepository, IAuthService…)
│   ├── Infrastructure/  # EF Core + Npgsql + NetTopologySuite, Repositories, Configurations, Auth (JWT, BCrypt)
│   ├── API/             # Controllers, Program.cs (injection de dépendances, JWT, CORS)
│   ├── create.sql       # Script de création du schéma, avec PostGIS (source de vérité du schéma)
│   └── docker-compose.yml  # PostgreSQL 16 + PostGIS, port hôte 5433
└── SandSpot_Front/   # Angular 22 (composants standalone, signals, nouveau control flow @if/@for)
    └── src/app/
        ├── core/        # Services (auth.ts → AuthService, zone.ts → ZoneService) et modèles
        ├── map/         # Carte Leaflet + leaflet.markercluster
        ├── navbar/, auth/ (modale de connexion), home/, filters/, sidebar/, my-alerts/, alert-card/
```

Sens des dépendances : `API → Application → Domain` et `Infrastructure → Application/Domain`. La couche Application ne dépend que d'interfaces, qui sont implémentées dans Infrastructure et branchées dans `Program.cs`.

### Base de données (PostgreSQL + PostGIS)

- `zone` : un terrain. La position est un `geometry(Point, 4326)` (X = longitude, Y = latitude). Les terrains n'ont pas de créateur.
- `alert` : une date et une heure, une description, `max_players`, `ball`, `net`, et des liens vers `zone`, `level` et `creator` (l'utilisateur).
- `join` : un utilisateur rejoint une alerte (clé primaire composée). Cette table remplace le « LIKE » prévu au départ.
- `message` : le chat d'une alerte.
- `review` : une note de 1 à 5 et un commentaire. **Un avis porte sur un terrain (`zone`), jamais sur une alerte.**
- `level` (Débutant, Intermédiaire, Avancé, Tous niveaux) et `role` (Admin, Joueur) sont remplis par `create.sql`.
- Le schéma est géré par `create.sql` et le mapping par les `IEntityTypeConfiguration` d'EF. Le projet n'utilise pas les migrations EF. Si tu changes le schéma, mets à jour **les deux**.

### Open Data

- Source : `equipements.sports.gouv.fr`, API Explore v2.1, jeu de données `data-es`, filtre `equip_type_name = "Terrain de beach-volley"`.
- Choix d'éco-conception : les données sont **importées dans notre base** au lieu d'être appelées à chaque affichage de la carte. L'import est fait par `ZoneImportService`, par lots de 100, en dédoublonnant sur la position.
- Aujourd'hui, l'import se lance à chaque démarrage de l'API, dans `Program.cs`. L'objectif est une **tâche planifiée** récurrente.

### Authentification

- JWT (issuer `SandSpotApi`, audience `SandSpotApp`, durée 2 h). La clé est lue dans `Jwt:Secret` (user-secrets, ne pas lire).
- Les rôles passent par le claim `ClaimTypes.Role` (`Admin` ou `Joueur`). Le front stocke le token dans `localStorage`.
- Droits prévus :
  - visiteur non inscrit : consulter la carte, les alertes et les avis ;
  - inscrit : en plus, créer et rejoindre une alerte, chatter et donner un avis ;
  - admin : gérer les terrains, supprimer les avis et les alertes.

### Position de l'utilisateur (donnée personnelle)

La géolocalisation est une donnée personnelle sensible. Ces règles sont **non négociables** :

- **Demande explicite** : la position n'est demandée qu'au clic sur « Ma position » (`MapStateService.locateMe()`), jamais au chargement. Précision basse (`enableHighAccuracy: false`).
- **Reste dans le navigateur** : la position exacte vit seulement dans le signal `reference` (mémoire de l'onglet). Jamais de `localStorage`, `sessionStorage` ni cookie.
- **Arrondie avant tout envoi** : tout ce qui part vers le serveur passe par `coarsen()` (`core/location-privacy.ts`, 2 décimales ≈ 1 km). Les coordonnées exactes ne servent qu'à l'affichage local (point bleu, cercle du rayon).
- **Jamais stockée côté serveur** : aucune colonne de position liée à un utilisateur, aucune table d'historique, aucun log de la position. Ne pas activer `HttpLogging` (ni logger l'URL ou ses paramètres) sur les routes qui reçoivent `lat`/`lng`.
- **Jamais exposée à un autre utilisateur** :
  - une alerte est rattachée à une **zone** (donnée publique), jamais à la position de son créateur ;
  - un nouveau lieu se choisit à la main sur la carte, jamais prérempli avec le GPS ;
  - l'API ne renvoie que des distances entre la position du demandeur et des **terrains publics**, jamais entre deux utilisateurs (sinon trilatération possible) ;
  - pas de fonction « joueurs autour de moi », pas de position dans le chat ni sur le profil.
- **HTTPS obligatoire** pour toute route qui reçoit une position.
- À mentionner dans la page de confidentialité : les tuiles de carte viennent des serveurs d'OpenStreetMap, qui voient la zone consultée.

## Lancer le projet

```bash
# Base de données (depuis SandSpot_Back, le .env est fourni par l'équipe)
docker compose up -d
# puis exécuter create.sql sur la base (port 5433)

# API (depuis SandSpot_Back/API) → https://localhost:7285 et http://localhost:5103
dotnet run --launch-profile https

# Front (depuis SandSpot_Front) → http://localhost:4200
npm install
npm start
```

Le front appelle l'API sur `https://localhost:7285` (URL en dur dans les services de `core/`). Côté API, le CORS n'autorise que `http://localhost:4200`.

## Conventions de code

- **Back** : un controller fin qui appelle un service de la couche Application, lequel passe par un repository défini par une interface. Les DTOs sont dans `Application/DTOs` (ou dans `API/DTOs` pour les requêtes HTTP). Le nommage des colonnes SQL est en snake_case, déclaré dans les Configurations. Pense à enregistrer chaque nouveau service ou repository dans `Program.cs`.
- **Front** : composants standalone (sans suffixe `Component`, par exemple `Map` ou `Navbar`), `inject()`, état géré avec des `signal` / `computed`, `input()` / `output()`, et le nouveau control flow (`@if`, `@for`). Prettier : `printWidth` 100, `singleQuote`.
- Charte graphique : les variables CSS sont dans `src/styles.css` (`--primary` turquoise, `--accent` sable, `--coral`). Les polices sont Baloo 2 pour les titres et Inter pour le texte.
- Les commentaires du code sont en français.

## Décisions et pistes déjà actées

- Le **chat** des alertes est **en temps réel** avec SignalR (`API/Hubs/ChatHub.cs`, route `/hubs/chat`), pour éviter d'interroger le serveur en boucle. À chaque message, les destinataires sont relus dans la table `join` (au lieu d'un groupe SignalR gardé en mémoire) : un joueur qui quitte l'alerte ne reçoit plus rien. L'historique passe par `GET /api/alerts/{id}/messages` (pages de 50).
- Les avis portent sur les terrains : ils enrichissent la donnée Open Data avec de l'information venant des utilisateurs.
- PostGIS est utilisé pour la recherche de terrains à proximité.

## Points connus à corriger

- Calcul de distance : le code multiplie des degrés par 111,32, ce qui fausse les distances est-ouest. Il faudrait utiliser `geography` ou une distance sphérique.
- `ZonesController.GetAllZones` n'a pas d'attribut `[HttpGet]`.
- `appsettings.json` contient la faute de frappe `ConnexionStrings`.
- `core/auth.spec.ts` et `core/zone.spec.ts` importent des noms qui n'existent pas.
- La page « Mes alertes » utilise des données fixes. Les filtres et la barre latérale sont encore à faire.

## Document de conception

Le PDF de réflexion initial (`../PROJET_BeachVolley.pdf`, hors du dépôt) décrit la vision, l'urbanisation (métier, fonctionnel, applicatif, technique) et les priorités MUST/COULD. **Son MCD et son script SQL sont dépassés** : c'est `create.sql` qui fait foi.
