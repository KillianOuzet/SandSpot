# ADR-0018 — Rechercher les terrains par nom et par ville, dans le navigateur

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #14 (#45)

## Contexte

La barre de recherche de la navbar n'était qu'un décor (« Ville, adresse… »). L'utilisateur doit
pouvoir retrouver un terrain en tapant le début de son nom ou de sa ville (« Aytr » → *Beach
Stadium*, Aytré), puis arriver sur ce terrain comme s'il avait cliqué sur son pin : la carte se
centre dessus et le panneau affiche ses infos, ses avis, sa météo et ses alertes.

Les terrains (environ un millier) sont **déjà en mémoire** : la carte les charge une fois au
démarrage ([ADR-0014](0014-carte-leaflet-et-filtres-cote-client.md)).

## Décision

- **La recherche se fait dans le navigateur**, sur la liste déjà chargée par `ZoneService`.
  **Aucune requête n'est envoyée pendant la frappe.**
- **Elle porte sur le nom du terrain et sur la ville**, sans tenir compte des accents ni des
  majuscules (`normalize`). Elle démarre à 2 lettres. Chaque mot tapé doit apparaître
  (« beach aytré » fonctionne).
- **Tri par pertinence** : d'abord les terrains dont le nom ou la ville *commence* par la saisie,
  puis ceux dont un mot commence par elle, puis ceux qui la contiennent. On garde 8 résultats au
  plus.
- **Une seule fonction pour tout le front** (`searchZones`, `core/zone-search.ts`) : elle sert à
  la navbar et au choix du terrain dans le formulaire d'alerte, qui avait sa propre copie.
- **Choisir un résultat revient à cliquer sur le pin.** La navbar appelle
  `MapStateService.focusZone()`, qui sélectionne le terrain et émet une *demande de focus*
  (`focusRequest`, un nouvel objet à chaque fois). La carte réagit à cette demande avec le même
  code qu'au clic (`highlightAndCenter`). Rechercher deux fois le même terrain recentre donc la
  carte, même si on l'a déplacée entre-temps. Depuis une autre page, on revient d'abord à la
  carte, qui met le terrain en avant dès que ses pins sont chargés.
- **Accessibilité** : le champ suit le modèle *combobox* de l'ARIA (`role="combobox"`, liste
  `listbox`, `aria-activedescendant`). Il s'utilise entièrement au clavier : ↑/↓ pour se
  déplacer, Entrée pour choisir, Échap pour fermer.
- Le texte d'aide devient « Terrain, ville… » : il annonce ce que la recherche sait vraiment faire.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Route d'API de recherche (`GET /api/zones?q=`), avec `ILIKE` ou recherche plein texte | Une requête à chaque lettre (ou après un délai) pour interroger des données que le navigateur a déjà. Plus de trafic, plus de charge serveur, et une réponse moins rapide. |
| Géocodage d'adresses (Nominatim, API Adresse du gouvernement) | Un service externe de plus, des quotas, et chaque saisie envoyée à un tiers. Notre besoin est de trouver un **terrain** : une adresse quelconque n'apporte rien si aucun terrain n'est à côté. |
| Bibliothèque de recherche approximative (Fuse.js…) | Une dépendance de plus à télécharger pour un millier de lignes courtes. La recherche par début de mot donne déjà les bons résultats. |
| Sélectionner seulement le terrain (`selectedZone`) sans demande de focus | Si le terrain est déjà sélectionné, la valeur ne change pas : la carte ne se recentrerait pas sur une deuxième recherche. |

## Conséquences

- **Positives** :
  - des résultats instantanés à chaque lettre, même hors connexion une fois la carte chargée ;
  - aucune requête supplémentaire (éco-conception) et aucune saisie envoyée à un tiers (RGPD) ;
  - un seul comportement de sélection, que l'on arrive par le pin ou par la recherche ;
  - une recherche identique dans la navbar et dans le formulaire d'alerte.
- **Négatives / limites** :
  - pas de recherche par adresse ni par code postal (le code postal est seulement affiché sous le
    nom) ;
  - pas de tolérance aux fautes de frappe (« aytre » marche, « aitré » non) ;
  - si le nombre de terrains devenait très grand (pays entiers), il faudrait une route de
    recherche côté serveur avec un index ;
  - depuis une autre page que la carte, la première recherche déclenche le chargement des
    terrains, qui sont rechargés une seconde fois à l'ouverture de la carte ;
  - la barre reste masquée sur mobile, faute de place dans la navbar.

## Pour la soutenance

- Les terrains sont déjà dans le navigateur : les rechercher là coûte zéro requête et répond
  instantanément. Appeler le serveur à chaque lettre serait plus lent et moins sobre.
- Architecture de l'information : on trouve un terrain par ce qu'on connaît (son nom ou sa ville),
  et le résultat ouvre exactement la même fiche que la carte, ce qui garde un parcours cohérent.
- Question probable : « Pourquoi ne pas chercher par adresse ? » Parce qu'il faudrait un
  géocodeur externe qui verrait chaque saisie, pour un besoin que la carte couvre déjà : on
  zoome sur le quartier et on voit les terrains.

## Dans le code

- `SandSpot_Front/src/app/core/zone-search.ts` (`searchZones`, `normalize`)
- `SandSpot_Front/src/app/navbar/navbar.ts`, `navbar.html` (champ et liste de résultats)
- `SandSpot_Front/src/app/core/map-state.ts` (`focusZone`, `focusRequest`)
- `SandSpot_Front/src/app/map/map.ts` (`highlightAndCenter`)
- `SandSpot_Front/src/app/alert-form/alert-form.ts` (même recherche pour choisir le terrain)
