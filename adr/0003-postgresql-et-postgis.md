# ADR-0003 — PostgreSQL 16 avec PostGIS pour stocker les terrains

- **Statut** : Accepté
- **Date** : 2026-09-22
- **Issue / PR** : #1, #22

## Contexte

La donnée centrale de l'application est **géographique** : un millier de terrains avec leur
position GPS, et le besoin de chercher « les terrains à moins de X km ». Les autres données
(utilisateurs, alertes, inscriptions, messages, avis) sont relationnelles, avec des contraintes
fortes : une inscription par joueur et par alerte, un avis par joueur et par terrain, des
suppressions en cascade.

## Décision

- **PostgreSQL 16 + PostGIS 3.4**, lancé en conteneur Docker (`postgis/postgis:16-3.4-alpine`, port hôte 5433).
- La position d'un terrain est une colonne `geometry(Point, 4326)` (WGS 84, X = longitude,
  Y = latitude), avec des **index spatiaux GiST** (`idx_zone_location`, et
  `idx_zone_location_geography` pour les distances en mètres).
- Accès par **EF Core + Npgsql + NetTopologySuite** : les fonctions spatiales écrites en C#
  (`IsWithinDistance`, `Distance`) sont traduites en SQL PostGIS (`ST_DWithin`, `ST_Distance`).
- Les règles d'intégrité sont dans la base elle-même : clés étrangères avec `ON DELETE CASCADE`
  ou `SET NULL`, `UNIQUE (author_id, zone_id)` pour les avis, `CHECK` sur la note et sur `max_players`.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Latitude et longitude dans deux colonnes `double` | Pas d'index spatial : une recherche par rayon parcourt toute la table et calcule la distance en C#. |
| MongoDB (index `2dsphere`) | Bon en géographie, mais nos données sont très relationnelles et on perdrait les contraintes d'intégrité. |
| SQL Server | Il a aussi des types spatiaux, mais il est plus lourd à lancer en Docker sur nos machines (Mac ARM). PostGIS est la référence open source. |

## Conséquences

- **Positives** : la recherche de proximité se fait dans la base, avec un index, et ne renvoie que
  les terrains utiles. La base garantit la cohérence même si un bug passe dans le code.
- **Négatives / limites** : `geometry` travaille en degrés, sur un plan. Les distances sont donc
  calculées en `geography` (sur l'ellipsoïde, en mètres), avec un second index sur cette
  expression. Voir [ADR-0006](0006-calcul-des-distances.md).

## Pour la soutenance

- L'index GiST évite de parcourir toute la table : seuls les terrains proches sont lus.
  C'est un gain de performance, et aussi d'énergie (éco-conception).
- Les contraintes sont dans la base : c'est la dernière ligne de défense de la cohérence des données.

## Dans le code

- `SandSpot_Back/create.sql`, `SandSpot_Back/docker-compose.yml`
- `SandSpot_Back/Infrastructure/Repositories/ZoneRepository.cs`
