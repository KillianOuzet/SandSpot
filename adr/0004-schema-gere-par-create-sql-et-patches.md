# ADR-0004 — Schéma géré par `create.sql` et des patches SQL, sans migrations EF

- **Statut** : Accepté
- **Date** : 2026-09-22 (complété le 2026-11-30 avec le dossier `patches/`)
- **Issue / PR** : #1, puis #40, #41, #42, #43

## Contexte

Le schéma utilise des fonctionnalités propres à PostgreSQL et PostGIS (extension `postgis`,
`geometry(Point, 4326)`, index GiST, `ON DELETE SET NULL`, `CHECK`). L'équipe connaît mieux le
SQL que les migrations EF. Chacun a sa propre base locale, avec des données de test qu'il ne
veut pas perdre à chaque changement de schéma.

## Décision

- **`create.sql` est la source de vérité du schéma.** Il recrée toute la base (`DROP` puis
  `CREATE`), et insère les rôles et les niveaux.
- Le mapping EF est écrit à la main dans des `IEntityTypeConfiguration` (`Infrastructure/Configurations`),
  avec les noms de colonnes en snake_case. **Un changement de schéma met à jour les deux.**
- Pour une base existante, chaque changement est livré aussi sous forme d'un **patch numéroté**
  dans `SandSpot_Back/patches/` (`001_review_zone.sql`, …, `005_zone_geography_index.sql`). Le patch
  est idempotent quand c'est possible (`IF NOT EXISTS`), s'exécute une fois et ne fait pas perdre de données.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Migrations EF Core (`dotnet ef migrations`) | Le C# généré pour PostGIS est moins lisible que le SQL, et les migrations créées en parallèle sur cinq branches entrent souvent en conflit (fichier *snapshot*). |
| Seulement `create.sql`, sans patch | Chaque changement obligerait toute l'équipe à vider sa base. |

## Conséquences

- **Positives** : le schéma se lit d'un coup d'œil dans un seul fichier commenté, et le jury peut
  le comparer au MCD. Les patches permettent d'avancer sans perdre les données de test.
- **Négatives / limites** : rien ne vérifie automatiquement que `create.sql`, les patches et les
  Configurations EF sont cohérents. Un oubli se voit seulement à l'exécution (colonne
  introuvable). Il n'y a pas non plus de table qui retient quels patches ont été appliqués.

## Pour la soutenance

- Le schéma est écrit en SQL, donc lisible par tous et proche du MCD (architecture de l'information).
- Les patches sont nos migrations, écrites à la main, versionnées et relues en PR.

## Dans le code

- `SandSpot_Back/create.sql`, `SandSpot_Back/patches/`
- `SandSpot_Back/Infrastructure/Configurations/`
