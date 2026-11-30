# ADR-0014 — Carte Leaflet + OpenStreetMap avec regroupement des marqueurs, filtres des alertes dans le navigateur

- **Statut** : Accepté
- **Date** : 2026-09-25 (carte), 2026-11-26 (filtres et panneau)
- **Issue / PR** : #5 (#26), #9 (#32), #25 (#33)

## Contexte

La carte est l'écran principal. Elle affiche environ un millier de terrains en France, et un
panneau liste les alertes proches selon des filtres (rayon, jours, créneaux, ballon, filet,
places libres, niveau). Il fallait une solution gratuite, sans clé, lisible avec beaucoup de
points, et qui ne surcharge ni le réseau ni le serveur à chaque mouvement de la carte.

## Décision

- **Leaflet** avec les tuiles **OpenStreetMap** (libres, sans clé). Les tuiles sont adoucies en
  CSS pour que les marqueurs ressortent.
- **`leaflet.markercluster`** : les terrains proches sont regroupés en une bulle avec leur nombre
  (dégroupés à partir du zoom 16). Le marqueur d'un terrain indique s'il y a des alertes.
- **Tous les terrains sont chargés une fois** (`GET /api/zones`, environ un millier de points, réponse
  légère), puis la carte se déplace sans nouvelle requête.
- **Les alertes des 7 prochains jours sont chargées une fois, et les filtres s'appliquent dans
  le navigateur** (`filterAlerts`, avec un `computed`). Le rayon est mesuré avec la formule de
  haversine, depuis la position **arrondie** ([ADR-0008](0008-protection-de-la-position-utilisateur.md)).
  La forme des critères (`AlertCriteria`) est la même que celle d'une future route d'API, si le
  volume devait l'exiger.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Google Maps / Mapbox | Clé d'API, quotas, conditions commerciales, et le suivi des utilisateurs par un tiers. |
| Recharger les terrains à chaque déplacement de la carte | Une requête par mouvement pour des données qui ne changent pas. |
| Filtrer les alertes côté serveur à chaque changement de filtre | Une requête par clic sur un filtre, et la position (même arrondie) envoyée à chaque fois. À notre volume (une semaine d'alertes), le navigateur filtre instantanément. |
| Afficher les marqueurs sans regroupement | Illisible à l'échelle de la France, et lent avec un millier de marqueurs. |

## Conséquences

- **Positives** : filtres instantanés et utilisables même avec une connexion lente, peu de
  requêtes (éco-conception), et la position ne quitte pas le navigateur pour filtrer.
- **Négatives / limites** :
  - si le nombre d'alertes explosait, il faudrait passer le filtrage côté serveur (avec PostGIS
    en `geography`, comme pour les terrains, voir [ADR-0006](0006-calcul-des-distances.md)) ;
  - les serveurs d'OSM voient la zone consultée, et leur politique d'usage limite le trafic :
    pour une mise en production, il faudrait un fournisseur de tuiles dédié ;
  - la recherche de terrains par nom et par ville a été ajoutée ensuite, sur le même principe
    (dans le navigateur, sans requête) : voir [ADR-0018](0018-recherche-de-terrains-dans-le-navigateur.md).

## Pour la soutenance

- Une seule requête pour les terrains, une seule pour les alertes, et ensuite tout est
  instantané : c'est plus sobre que de rappeler le serveur à chaque clic.
- Le regroupement des marqueurs rend la carte lisible (architecture de l'information appliquée
  à l'interface).

## Dans le code

- `SandSpot_Front/src/app/map/map.ts`
- `SandSpot_Front/src/app/core/alert-filters.ts` (`filterAlerts`, `distanceKm`)
- `SandSpot_Front/src/app/sidebar/sidebar.ts`, `SandSpot_Front/src/app/filters/`
