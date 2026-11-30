# ADR-0002 — Architecture en couches (clean architecture) pour l'API .NET

- **Statut** : Accepté
- **Date** : 2026-09-18
- **Issue / PR** : #1 (init ORM), #22

## Contexte

L'API doit gérer des règles métier (droits sur les alertes, places limitées, avis uniques…),
une base PostgreSQL/PostGIS et plusieurs services externes (Open Data, Open-Meteo). Cinq
personnes travaillent en parallèle, chacune sur sa fonctionnalité et sa branche.

## Décision

L'API est découpée en quatre projets C# (.NET 10), avec des dépendances orientées vers le métier :

```
API ──────────► Application ──► Domain
Infrastructure ─► Application, Domain
```

- **Domain** : les entités (`User`, `Zone`, `Alert`, `Join`, `Message`, `Review`, `Level`, `Role`), sans aucune dépendance.
- **Application** : les services métier (`AlertService`, `ChatService`, `UserService`…), les DTOs
  et les **interfaces** dont ils ont besoin (`IAlertRepository`, `IPasswordHasher`, `IWeatherProvider`…).
- **Infrastructure** : les implémentations techniques de ces interfaces (EF Core + Npgsql +
  NetTopologySuite, BCrypt, JWT, Open-Meteo).
- **API** : des controllers fins et le hub SignalR, qui lisent la requête, appellent un service
  et traduisent ses exceptions en codes HTTP (`ApiControllerBase.Handle`).

Le branchement se fait par injection de dépendances : `Program.cs` pour les services,
`Infrastructure/DependencyInjection.cs` pour les implémentations. Ce fichier est partagé avec
le programme `Importer` ([ADR-0005](0005-import-open-data-dans-notre-base.md)).

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Un seul projet, avec la logique dans les controllers | Plus rapide au début, mais les règles se dispersent dans le code HTTP et le hub SignalR devrait les dupliquer. |
| Microservices | Disproportionné pour un projet étudiant : déploiement, réseau et cohérence des données compliqués pour aucun gain. |

## Conséquences

- **Positives** :
  - les règles sont écrites une seule fois. Par exemple, « seuls les inscrits accèdent au chat »
    est vérifiée par `ChatService`, que l'appel vienne du controller HTTP ou du hub SignalR ;
  - la couche Application ne connaît ni HTTP ni EF : on pourrait changer de fournisseur météo
    ou de base sans la toucher ;
  - chacun peut travailler sur sa couche avec peu de conflits Git.
- **Négatives / limites** : plus de fichiers par fonctionnalité (interface + implémentation +
  DTO + service + controller), et il faut penser à enregistrer chaque service dans `Program.cs`.
  Quelques services historiques (`MetierZone`, `MetierWeather`) n'ont pas d'interface : c'est un
  écart à harmoniser.

## Pour la soutenance

- Le métier est au centre et ne dépend de rien. Les détails techniques (base, HTTP, API externes) sont
  remplaçables, parce que Application ne voit que des interfaces.
- Les droits sont vérifiés dans la couche Application, la seule par laquelle passent toutes les
  modifications. Le front ne fait que masquer les boutons, ce n'est pas une sécurité.

## Dans le code

- `SandSpot_Back/API/Controllers/ApiControllerBase.cs` : lecture de l'utilisateur dans le JWT (`Requester`) et traduction des exceptions métier (`NotFound` → 404, `Forbidden` → 403, `BusinessRule` → 400).
- `SandSpot_Back/Application/Exceptions/BusinessExceptions.cs`
- `SandSpot_Back/Infrastructure/DependencyInjection.cs`
