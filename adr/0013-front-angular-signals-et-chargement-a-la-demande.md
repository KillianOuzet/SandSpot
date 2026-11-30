# ADR-0013 — Front Angular en composants standalone et signals, avec chargement à la demande

- **Statut** : Accepté
- **Date** : 2026-09-23 (squelette), complété le 2026-11-29 (refactoring #34)
- **Issue / PR** : #23 (#24), #34 (#35)

## Contexte

Le front affiche une carte avec un millier de terrains, un panneau d'alertes filtrables, des
fiches de terrain, un chat et un profil. Plusieurs vues lisent les mêmes données : par exemple,
une alerte créée doit apparaître à la fois sur la carte, dans le panneau et dans « Mes alertes ».
Le site doit aussi rester léger, notamment sur mobile.

## Décision

- **Angular 22**, en **composants standalone** (sans `NgModule`), avec `inject()`, `input()` /
  `output()` et le nouveau *control flow* (`@if`, `@for`, `@defer`).
- **État partagé dans des services à base de `signal` / `computed`** : `MapStateService` pour les
  filtres et le point de référence, `AlertService` pour les listes d'alertes, `UnreadService` pour
  les messages non lus. Une modification met à jour toutes les vues sans recharger la page.
- **Chargement à la demande** (éco-conception) :
  - chaque page est un fichier JavaScript à part (`loadComponent`), téléchargé seulement quand on y
    va. Leaflet n'est chargé qu'avec la carte ;
  - la modale de création d'alerte est chargée avec `@defer`, à sa première ouverture ;
  - la bibliothèque SignalR n'est téléchargée que pour un utilisateur connecté, par `import()`
    dynamique ([ADR-0016](0016-messages-non-lus.md)) ;
  - les avis et la météo d'un terrain ne sont demandés qu'à l'ouverture de sa fiche.
- Les pages réservées aux inscrits (Profil) sont protégées par un *guard*. C'est un confort
  d'interface : la vraie protection reste l'`[Authorize]` de l'API.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| NgRx (store Redux) | Beaucoup de code répétitif pour un état modeste. Les signals suffisent et sont natifs. |
| RxJS `BehaviorSubject` partout | Fonctionne, mais les signals sont plus lisibles, synchrones, et `computed` recalcule seulement ce qui dépend d'une valeur modifiée. |
| Tout charger d'emblée | Le premier affichage contiendrait le code de toutes les pages, et des bibliothèques (Leaflet, SignalR) qu'un visiteur n'utilisera peut-être jamais. |

## Conséquences

- **Positives** : premier chargement plus léger, état cohérent entre les vues, et du code
  homogène grâce aux conventions communes (Prettier, nommage sans suffixe `Component`).
- **Négatives / limites** : une petite attente à la première ouverture d'une page (le fichier est
  ensuite en cache). L'URL de l'API est écrite en dur dans les services : il faudra une
  configuration par environnement pour déployer.

## Pour la soutenance

- Un visiteur qui reste sur la carte ne télécharge jamais le code du chat, du profil ni de la
  création d'alerte.
- `computed` ne recalcule que ce qui dépend d'une valeur modifiée : le filtrage des alertes ne se
  refait que si un filtre change.

## Dans le code

- `SandSpot_Front/src/app/app.routes.ts`, `SandSpot_Front/src/app/app.html` (`@defer`)
- `SandSpot_Front/src/app/core/map-state.ts`, `core/alert.ts`, `core/unread.ts`
