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
│   ├── API/             # Controllers, Hubs/ChatHub.cs (SignalR), Program.cs (injection de dépendances, JWT, CORS)
│   ├── Importer/        # Programme console d'import de l'Open Data (planifiable, code de sortie 0/1)
│   ├── create.sql       # Script de création du schéma, avec PostGIS (source de vérité du schéma)
│   ├── patches/         # Patches SQL numérotés pour mettre à jour une base existante
│   └── docker-compose.yml  # PostgreSQL 16 + PostGIS, port hôte 5433
├── SandSpot_Front/   # Angular 22 (composants standalone, signals, nouveau control flow @if/@for/@defer)
│   └── src/app/
│       ├── core/        # Services (auth, zone, alert, chat, unread, user, weather, review…), guard, intercepteur, modèles
│       ├── map/         # Carte Leaflet + leaflet.markercluster
│       ├── navbar/ (cloche, menu du compte), auth/ (modale de connexion), home/, filters/, sidebar/
│       ├── my-alerts/, alert-card/, alert-detail/, alert-form/, alert-chat/
│       └── spot-detail/, zone-reviews/, zone-weather/, profile/
└── adr/              # Architecture Decision Records : le pourquoi de chaque choix (index dans adr/README.md)
```

Sens des dépendances : `API → Application → Domain` et `Infrastructure → Application/Domain`. La couche Application ne dépend que d'interfaces, qui sont implémentées dans Infrastructure et branchées dans `Program.cs`.

### Base de données (PostgreSQL + PostGIS)

- `user` : pseudo, email unique, mot de passe haché (BCrypt), rôle, `created_at` (« Membre depuis »).
- `zone` : un terrain, importé de l'Open Data. La position est un `geometry(Point, 4326)` (X = longitude, Y = latitude). Les terrains n'ont pas de créateur : **les utilisateurs ne peuvent pas ajouter de terrain** (choix acté, la modération serait trop lourde).
- `alert` : une date et une heure, une description, `max_players`, `ball`, `net`, et des liens vers `zone`, `level` et `creator_id`. `creator_id` est **nullable** (`ON DELETE SET NULL`) : quand l'organisateur supprime son compte, l'alerte reste pour les inscrits, anonymisée.
- `join` : un utilisateur rejoint une alerte (clé primaire composée). Cette table remplace le « LIKE » prévu au départ et sert de **source de vérité** : nombre de joueurs (l'organisateur y est inscrit), accès au chat, messages non lus (`last_read_message_id`).
- `message` : le chat d'une alerte (index `idx_message_alert (alert_id, id)`).
- `review` : une note de 1 à 5 et un commentaire. **Un avis porte sur un terrain (`zone`), jamais sur une alerte**, un seul par joueur et par terrain (`UNIQUE (author_id, zone_id)`).
- `level` (Débutant, Intermédiaire, Avancé, Tous niveaux) et `role` (Admin, Joueur) sont remplis par `create.sql`.
- Le schéma est géré par `create.sql` et le mapping par les `IEntityTypeConfiguration` d'EF. Le projet n'utilise pas les migrations EF. Si tu changes le schéma, mets à jour **les trois** : `create.sql`, la Configuration EF, et un nouveau patch numéroté dans `patches/` (idempotent si possible) pour les bases existantes.
- **Distances** : toujours en `geography` via `EF.Functions.Distance(..., true)` / `EF.Functions.IsWithinDistance(..., mètres, true)`, ce qui donne des mètres sur l'ellipsoïde WGS 84. Index `idx_zone_location_geography` sur `(location::geography)`. **Ne jamais convertir des degrés en km** (pas de × 111,32). Voir `adr/0006`.

### Open Data

- Source : `equipements.sports.gouv.fr`, API Explore v2.1, jeu de données `data-es`, filtre `equip_type_name = "Terrain de beach-volley"`.
- Choix d'éco-conception : les données sont **importées dans notre base** au lieu d'être appelées à chaque affichage de la carte. L'import est fait par `ZoneImportService`, par lots de 100, en dédoublonnant sur la position.
- L'import ne se fait plus au démarrage de l'API : c'est le programme `Importer` (`dotnet run --project Importer`), qui s'arrête avec un code de sortie pour être lancé par une **tâche planifiée** (cron…). Une relance n'ajoute que les nouveaux terrains.

### Authentification

- JWT (issuer `SandSpotApi`, audience `SandSpotApp`, durée 2 h). La clé est lue dans `Jwt:Secret` (user-secrets, ne pas lire). Le token contient l'id (`sub`), l'email, le pseudo (`name`) et le rôle.
- Les rôles passent par le claim `ClaimTypes.Role` (`Admin` ou `Joueur`). Le front stocke le token dans `localStorage`. L'intercepteur ne l'envoie qu'à notre API.
- Pour le hub SignalR, le token passe dans `access_token`, accepté uniquement sur `/hubs/chat`.
- Les droits fins (organisateur ou admin, auteur de l'avis, membre du chat) sont vérifiés dans les services de la couche Application, jamais seulement dans le front.
- Droits prévus :
  - visiteur non inscrit : consulter la carte, les alertes et les avis ;
  - inscrit : en plus, créer et rejoindre une alerte, chatter et donner un avis ;
  - admin : gérer les terrains, supprimer les avis et les alertes.

### Position de l'utilisateur (donnée personnelle)

La géolocalisation est une donnée personnelle sensible. Ces règles sont **non négociables** :

- **Demande explicite** : la position n'est demandée qu'au clic sur « Ma position » (`MapStateService.locateMe()`), jamais au chargement. Précision basse (`enableHighAccuracy: false`).
- **Reste dans le navigateur** : la position exacte vit seulement dans le signal `reference` (mémoire de l'onglet). Jamais de `localStorage`, `sessionStorage` ni cookie.
- **Arrondie avant tout envoi** : tout ce qui part vers le serveur passe par `coarsen()` (`core/location-privacy.ts`, 2 décimales ≈ 1 km). Les coordonnées exactes ne servent qu'à l'affichage local (point bleu, cercle du rayon). Aujourd'hui, le filtrage des alertes par rayon se fait dans le navigateur (`core/alert-filters.ts`), à partir de la position arrondie.
- **Jamais stockée côté serveur** : aucune colonne de position liée à un utilisateur, aucune table d'historique, aucun log de la position. Ne pas activer `HttpLogging` (ni logger l'URL ou ses paramètres) sur les routes qui reçoivent `lat`/`lng`.
- **Jamais exposée à un autre utilisateur** :
  - une alerte est rattachée à une **zone** (donnée publique), jamais à la position de son créateur ;
  - une alerte se crée sur un terrain existant, choisi sur la carte, jamais à partir du GPS ;
  - l'API ne renvoie que des distances entre la position du demandeur et des **terrains publics**, jamais entre deux utilisateurs (sinon trilatération possible) ;
  - pas de fonction « joueurs autour de moi », pas de position dans le chat ni sur le profil.
- **HTTPS obligatoire** pour toute route qui reçoit une position.
- À mentionner dans la page de confidentialité : les tuiles de carte viennent des serveurs d'OpenStreetMap, qui voient la zone consultée.

## Lancer le projet

```bash
# Base de données (depuis SandSpot_Back, le .env est fourni par l'équipe)
docker compose up -d
# puis exécuter create.sql sur une base neuve (port 5433),
# ou les nouveaux fichiers de patches/ sur une base existante

# Import des terrains Open Data (depuis SandSpot_Back), à relancer de temps en temps
dotnet run --project Importer

# API (depuis SandSpot_Back/API) → https://localhost:7285 et http://localhost:5103
dotnet run --launch-profile https

# Front (depuis SandSpot_Front) → http://localhost:4200
npm install
npm start
```

Le front appelle l'API sur `https://localhost:7285` (URL en dur dans les services de `core/`). Côté API, le CORS n'autorise que `http://localhost:4200` (avec `AllowCredentials`, requis par SignalR). Pour tester le chat à deux, utiliser une fenêtre de navigation privée : le JWT est dans le `localStorage`, qui est séparé.

## Conventions de code

- **Back** : un controller fin qui appelle un service de la couche Application, lequel passe par un repository défini par une interface. Les DTOs sont dans `Application/DTOs` (ou dans `API/DTOs` pour les requêtes HTTP). Le nommage des colonnes SQL est en snake_case, déclaré dans les Configurations. Pense à enregistrer chaque nouveau service ou repository dans `Program.cs`.
- **Front** : composants standalone (sans suffixe `Component`, par exemple `Map` ou `Navbar`), `inject()`, état géré avec des `signal` / `computed`, `input()` / `output()`, et le nouveau control flow (`@if`, `@for`). Prettier : `printWidth` 100, `singleQuote`.
- **Chargement à la demande (éco-conception)** : chaque page est chargée avec `loadComponent`, la modale d'alerte avec `@defer`, et SignalR par `import()` dynamique (uniquement pour un utilisateur connecté). Ne pas importer statiquement une grosse bibliothèque dans un fichier du bundle initial (navbar, core chargé au démarrage…).
- Charte graphique : les variables CSS sont dans `src/styles.css` (`--primary` turquoise, `--accent` sable, `--coral`). Les polices sont Baloo 2 pour les titres et Inter pour le texte.
- Les commentaires du code sont en français.

## Décisions et pistes déjà actées

Chaque décision importante est expliquée dans un **ADR** du dossier `adr/` (index dans `adr/README.md`). **Quand tu prends ou proposes une décision d'architecture ou d'implémentation importante, ajoute un ADR** à partir de `adr/modele.md` (numéro suivant), mets à jour l'index, et ne réécris pas un ADR existant : crée-en un nouveau qui le remplace. En résumé :

- Le **chat** des alertes est **en temps réel** avec SignalR (`API/Hubs/ChatHub.cs`, route `/hubs/chat`), pour éviter d'interroger le serveur en boucle. À chaque message, les destinataires sont relus dans la table `join` (au lieu d'un groupe SignalR gardé en mémoire) : un joueur qui quitte l'alerte ne reçoit plus rien. L'historique passe par `GET /api/alerts/{id}/messages` (pages de 50).
- **Notifications** : seulement des points rouges dans l'interface (cloche, « Mes alertes », cartes d'alertes) pour les messages non lus. **Pas d'email ni de notification du navigateur.** Repère `join.last_read_message_id`, routes `GET /api/alerts/unread` et `PUT /api/alerts/{id}/read`, mise à jour en direct par la connexion SignalR (`core/unread.ts`).
- **Compte** (`/api/users/me`, page `/profil`) : changer l'email ou le mot de passe demande le mot de passe actuel. La suppression du compte efface réellement la ligne `user` (cascade sur inscriptions, messages et avis), anonymise ses alertes (`creator_id` à NULL) et supprime ses alertes à venir sans autre joueur.
- Les avis portent sur les terrains : ils enrichissent la donnée Open Data avec de l'information venant des utilisateurs.
- PostGIS est utilisé pour la recherche de terrains à proximité, avec des distances en `geography`.
- La météo des terrains vient d'Open-Meteo, toujours via notre API (`/api/zones/{id}/weather`), avec un cache serveur de 1 h et un cache navigateur de 15 min.

## Points connus à corriger

- `ZonesController.GetAllZones` n'a pas d'attribut `[HttpGet]`.
- `API/appsettings.json` contient la faute de frappe `ConnexionStrings` (la vraie chaîne vient des user-secrets).
- `core/auth.spec.ts` et `core/zone.spec.ts` importent des noms qui n'existent pas (`Auth`, `Zone` au lieu de `AuthService`, `ZoneService`).
- `MetierZone` et `MetierWeather` n'ont pas d'interface, contrairement aux autres services.
- La barre de recherche « Ville, adresse… » et le lien « Mot de passe oublié » ne sont pas branchés.
- Le dédoublonnage de l'import compare encore les positions en degrés (0,0001°) : c'est une tolérance, pas une distance affichée.

## Document de conception

Le PDF de réflexion initial (`../PROJET_BeachVolley.pdf`, hors du dépôt) décrit la vision, l'urbanisation (métier, fonctionnel, applicatif, technique) et les priorités MUST/COULD. **Son MCD et son script SQL sont dépassés** : c'est `create.sql` qui fait foi.
