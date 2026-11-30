# ADR-0006 — Calculer les distances sur l'ellipsoïde (`geography`) plutôt qu'en degrés

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #44

## Contexte

Les positions sont stockées en `geometry(Point, 4326)`, c'est-à-dire en **degrés**. Pour obtenir
des kilomètres, l'API multipliait la distance PostGIS par 111,32 (et divisait le rayon par 111,32).
Or 111,32 km ne vaut que pour un degré de **latitude**. Un degré de longitude mesure
111,32 × cos(latitude) : **77,3 km** à La Rochelle (46° N, mesuré dans notre base). Les distances
est-ouest étaient donc surestimées d'environ 44 %, et le « cercle » de recherche était en réalité
une ellipse aplatie.

Exemple réel, depuis La Rochelle :
- un terrain à Brioux-sur-Boutonne était annoncé à **103 km** au lieu de **72 km** ;
- dans un rayon de 25 km, l'API trouvait **3 terrains au lieu de 6**.

Le front, lui, calcule les distances des alertes avec la formule de **haversine** (distance sur la
sphère), qui était déjà correcte.

## Décision

Les calculs de distance sont faits par PostGIS sur le type **`geography`**, qui mesure sur
l'**ellipsoïde WGS 84** et renvoie des **mètres** :

- en C#, `EF.Functions.IsWithinDistance(z.Location, point, rayonEnMètres, useSpheroid: true)` et
  `EF.Functions.Distance(z.Location, point, useSpheroid: true)`. Npgsql les traduit en
  `ST_DWithin(..., TRUE)` et `ST_Distance(..., TRUE)`. Ces fonctions n'existent qu'en `geography` :
  PostGIS y convertit implicitement la colonne `geometry` SRID 4326 ;
- un **index sur la même expression** : `CREATE INDEX idx_zone_location_geography ON zone USING
  GIST ((location::geography))` (dans `create.sql` et `patches/005_zone_geography_index.sql`).
  `EXPLAIN` confirme que PostGIS l'utilise (*Index Scan*) ;
- la colonne reste en `geometry` : l'index `idx_zone_location` garde son usage pour le
  dédoublonnage de l'import, et aucune donnée n'est migrée ;
- la constante 111,32 est supprimée. Le tri se fait sur la distance brute en base, et l'arrondi à
  2 décimales en C# (PostgreSQL n'a pas de `round(double precision, int)`).

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Garder × 111,32 | Jusqu'à 44 % d'erreur à nos latitudes : des terrains proches disparaissaient de la recherche. |
| Passer la colonne en `geography(Point, 4326)` | Plus « pur », mais il faut migrer la colonne, et `ST_X` / `ST_Y` ainsi que le dédoublonnage de l'import travaillent en `geometry`. Le cast avec un index sur l'expression donne le même résultat sans migration. |
| Haversine en C# après lecture | Correct, mais il faut charger tous les terrains pour les filtrer : on perd l'index. |
| Projection locale (Lambert 93, EPSG:2154) | Très précise en France métropolitaine, mais fausse pour les DOM, qui sont aussi dans les données. |
| Sphère (`useSpheroid: false`) | Un peu plus rapide, mais jusqu'à 0,3 % d'erreur. À un millier de terrains, la différence de coût est négligeable. |

## Conséquences

- **Positives** :
  - distances justes partout, métropole comme outre-mer, avec la recherche par rayon qui utilise
    toujours un index ;
  - vérifié sur notre base : dans des rayons de 10, 25 et 50 km, l'API trouve exactement les mêmes
    terrains qu'un calcul haversine indépendant, à 60 m près.
- **Négatives / limites** :
  - le calcul sur l'ellipsoïde est un peu plus coûteux qu'en plan (imperceptible à notre volume) ;
  - deux index sur la même colonne (`geometry` et `geography`), donc un peu plus de place et
    d'écriture à l'import ;
  - le dédoublonnage de l'import compare encore les positions en degrés (0,0001°, environ
    8 à 11 m). C'est une tolérance, pas une distance affichée, donc sans conséquence pour l'utilisateur.

## Pour la soutenance

- On sait expliquer l'erreur : un degré de longitude rétrécit avec le cosinus de la latitude.
  On l'a mesurée (103 km au lieu de 72, 3 terrains au lieu de 6) et corrigée.
- On garde l'index : la recherche reste rapide et sobre, parce que PostGIS n'examine que les
  terrains candidats.

## Dans le code

- `SandSpot_Back/Infrastructure/Repositories/ZoneRepository.cs` (`GetAll`, `GetNearbyZones`)
- `SandSpot_Back/Application/Services/MetierZone.cs` (rayon converti en mètres)
- `SandSpot_Back/create.sql`, `SandSpot_Back/patches/005_zone_geography_index.sql`
- `SandSpot_Front/src/app/core/alert-filters.ts` (`distanceKm`, haversine côté front)
