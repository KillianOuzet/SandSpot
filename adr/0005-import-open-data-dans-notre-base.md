# ADR-0005 — Importer l'Open Data dans notre base, avec un programme séparé et planifiable

- **Statut** : Accepté
- **Date** : 2026-10-05 (import), 2026-11-29 (programme `Importer` séparé)
- **Issue / PR** : #8 (#29), #36 (#37)

## Contexte

Le sujet impose d'utiliser de l'Open Data. Notre source est le recensement des équipements
sportifs du ministère des Sports (`equipements.sports.gouv.fr`, API Explore v2.1, jeu
`data-es`, filtre `equip_type_name = "Terrain de beach-volley"`), soit environ un millier de
terrains. Ces données changent rarement (quelques ajouts par an), alors que la carte est
affichée à chaque visite.

Au départ, l'import se lançait à chaque démarrage de l'API, dans `Program.cs`. Le démarrage
était ralenti, l'API dépendait de la disponibilité du site du ministère, et le serveur était
appelé pour rien à chaque redémarrage.

## Décision

1. **Les terrains sont copiés dans notre table `zone`.** La carte lit notre base, jamais l'API du
   ministère en direct.
2. L'import (`ZoneImportService`) récupère les données **par lots de 100** (pagination
   `limit`/`offset`), ignore les fiches sans nom ou sans coordonnées, et **dédoublonne sur la
   position**. Un terrain déjà présent à moins de 0,0001° (environ 10 m) n'est pas recréé, si bien
   qu'une relance n'ajoute que les nouveaux. Chaque lot est enregistré en un seul `SaveChanges`.
3. L'import est un **programme console à part** (`SandSpot_Back/Importer`) : il fait l'import, puis
   s'arrête avec un code de sortie (0 = succès, 1 = échec). C'est ce qu'attend un planificateur
   (cron, Planificateur de tâches, CronJob Kubernetes) pour en faire une tâche **récurrente**, par
   exemple chaque semaine. Il réutilise `AddInfrastructure` et les mêmes user-secrets que l'API.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Appeler l'API Open Data à chaque affichage de la carte | Un millier d'enregistrements retéléchargés à chaque visite pour des données quasi fixes. L'appli tomberait aussi en panne quand le site du ministère est indisponible. |
| Import au démarrage de l'API (version initiale) | Démarrage lent, appels inutiles à chaque redémarrage, et pas de planification possible. |
| Tâche de fond dans l'API (`BackgroundService`) | Possible, mais l'import vivrait dans le même processus que les requêtes des utilisateurs. Un programme à part se planifie et se surveille plus simplement. |

## Conséquences

- **Positives** :
  - **éco-conception** : un import par semaine au lieu d'un appel par visite, et notre serveur
    ne renvoie que ce dont la carte a besoin ;
  - **résilience** : la carte marche même si la source est en panne ;
  - **enrichissement** : nos tables peuvent relier la donnée publique à la donnée des utilisateurs
    (alertes et avis, voir [ADR-0011](0011-avis-sur-les-terrains.md)).
- **Négatives / limites** :
  - la copie peut avoir jusqu'à une période d'import de retard sur la source ;
  - l'import n'ajoute que des terrains : un terrain modifié ou supprimé à la source n'est pas
    mis à jour chez nous ;
  - le dédoublonnage lance une requête par fiche (environ 1 000 requêtes rapides sur l'index
    spatial), acceptable pour un import hebdomadaire.

## Pour la soutenance

- On importe l'Open Data une fois, puis on le sert nous-mêmes : moins d'appels réseau,
  indépendance vis-à-vis de la source, et possibilité de relier cette donnée publique aux nôtres.
- L'import est un programme à part, avec un code de sortie, pour qu'il soit planifiable et que
  ses échecs soient visibles.

## Dans le code

- `SandSpot_Back/Importer/Program.cs` (lancement : `dotnet run --project Importer`)
- `SandSpot_Back/Application/Services/ZoneImportService.cs`
- `SandSpot_Back/Infrastructure/Repositories/ZoneRepository.cs` (`ExistsAsync`)
