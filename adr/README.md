# Décisions d'architecture (ADR)

Ce dossier rassemble les **Architecture Decision Records** de SandSpot : pour chaque choix
important, le contexte, la décision, les alternatives écartées, les conséquences assumées et les
arguments pour la soutenance. Le pourquoi de cette démarche est dans [ADR-0001](0001-consigner-les-decisions-avec-des-adr.md).

## Ajouter un ADR

1. Copier [modele.md](modele.md) en `NNNN-titre-en-minuscules.md` (numéro suivant, quatre chiffres).
2. Le remplir **court** : une page suffit. Écrire les limites franchement.
3. L'ajouter au tableau ci-dessous, dans la PR de la fonctionnalité concernée.
4. Une décision change ? On ne réécrit pas l'ancien ADR : on en crée un nouveau, et l'ancien
   passe au statut « Remplacé par ADR-NNNN ».

## Index

| N° | Décision | Thème | Statut |
|---|---|---|---|
| [0001](0001-consigner-les-decisions-avec-des-adr.md) | Consigner les décisions avec des ADR | Méthode | Accepté |
| [0002](0002-architecture-en-couches-de-l-api.md) | Architecture en couches (clean architecture) pour l'API | Back | Accepté |
| [0003](0003-postgresql-et-postgis.md) | PostgreSQL 16 + PostGIS pour les terrains | Données | Accepté |
| [0004](0004-schema-gere-par-create-sql-et-patches.md) | Schéma géré par `create.sql` et des patches, sans migrations EF | Données | Accepté |
| [0005](0005-import-open-data-dans-notre-base.md) | Importer l'Open Data dans notre base, par un programme planifiable | Open Data · Éco-conception | Accepté |
| [0006](0006-calcul-des-distances.md) | Calculer les distances sur l'ellipsoïde (`geography`) | Données | Accepté |
| [0007](0007-authentification-jwt-et-bcrypt.md) | Authentification JWT, mots de passe BCrypt | Sécurité | Accepté |
| [0008](0008-protection-de-la-position-utilisateur.md) | La position de l'utilisateur ne quitte pas son navigateur | RGPD | Accepté |
| [0009](0009-modele-des-alertes.md) | Alerte rattachée à un terrain, `join` source de vérité | Métier | Accepté |
| [0010](0010-verrou-pour-la-derniere-place.md) | Verrou de ligne pour la dernière place | Métier · Concurrence | Accepté |
| [0011](0011-avis-sur-les-terrains.md) | Avis sur les terrains, un par joueur | Métier · Open Data | Accepté |
| [0012](0012-meteo-open-meteo-avec-cache.md) | Météo Open-Meteo via notre API, avec cache | Service externe · Éco-conception | Accepté |
| [0013](0013-front-angular-signals-et-chargement-a-la-demande.md) | Angular standalone, signals, chargement à la demande | Front · Éco-conception | Accepté |
| [0014](0014-carte-leaflet-et-filtres-cote-client.md) | Carte Leaflet + OSM, marqueurs regroupés, filtres dans le navigateur | Front · Éco-conception | Accepté |
| [0015](0015-chat-temps-reel-signalr.md) | Chat temps réel SignalR, destinataires relus en base | Temps réel | Accepté |
| [0016](0016-messages-non-lus.md) | Messages non lus : repère dans `join`, points rouges en direct | Temps réel | Accepté |
| [0017](0017-gestion-du-compte-et-suppression-rgpd.md) | Gestion du compte et vraie suppression (RGPD) | RGPD · Sécurité | Accepté |
| [0018](0018-recherche-de-terrains-dans-le-navigateur.md) | Recherche de terrains par nom et ville, dans le navigateur | Front · Éco-conception | Accepté |

## Lecture rapide par thème de soutenance

- **Open Data** : 0005, 0011, 0009
- **Éco-conception** : 0005, 0012, 0013, 0014, 0015, 0016, 0018
- **RGPD et données personnelles** : 0008, 0017, 0007, 0018
- **Cohérence des données** : 0003, 0004, 0009, 0010
- **Limites connues** : 0007 (JWT dans le `localStorage`), 0014 (tuiles OSM), 0015 (un seul serveur pour SignalR)
- **Erreur détectée puis corrigée** : 0006 (distances)
