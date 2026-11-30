# ADR-0011 — Les avis portent sur les terrains, un seul avis par joueur et par terrain

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #16 (#40)

## Contexte

Le schéma initial prévoyait des avis sur les **alertes** (`review.target_id → alert`). Or une
alerte est éphémère : passé la date, son avis n'aide plus personne. Ce qui intéresse les joueurs
dure plus longtemps : **l'état d'un terrain** (sable, filets, éclairage, affluence), une
information que l'Open Data ne donne pas.

## Décision

- Un avis (note de 1 à 5, commentaire de 1 000 caractères au plus) porte sur un **terrain** (`zone_id`).
- **Un avis par joueur et par terrain** : contrainte `UNIQUE (author_id, zone_id)` en base, et
  message clair côté service (« tu peux le modifier »). Le joueur modifie son avis au lieu d'en
  ajouter un autre, et `updated_at` indique qu'il a été modifié.
- Lecture ouverte aux visiteurs. Création pour les inscrits. Modification et suppression par
  l'auteur ou un admin.
- Le détail d'un terrain reçoit **en une seule réponse** la liste des avis, la moyenne, le nombre
  d'avis et la répartition par étoile. La synthèse est calculée en mémoire sur la liste déjà
  chargée (quelques dizaines d'avis au plus).
- Les avis ne sont chargés qu'à l'ouverture du détail d'un terrain, jamais avec la carte.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Avis sur les alertes (schéma initial) | Information périssable, sans valeur après la partie. |
| Plusieurs avis par joueur | Un seul joueur pourrait faire monter ou chuter la moyenne. |
| Moyenne stockée dans `zone` | Donnée dupliquée à resynchroniser à chaque avis. La calculer est instantané à notre volume. |

## Conséquences

- **Positives** : **la donnée des utilisateurs enrichit l'Open Data**. Le terrain public devient
  une fiche vivante, ce qui est au cœur du sujet (architecture de l'information). La moyenne est
  difficile à manipuler.
- **Négatives / limites** : la migration de l'ancien schéma supprime les avis existants
  (`patches/001_review_zone.sql`), ce qui était sans conséquence puisque la table était vide. Il
  n'y a pas de modération a priori : seul l'admin peut supprimer un avis.

## Pour la soutenance

- Le croisement entre l'Open Data et la donnée produite par les utilisateurs se joue ici : le
  ministère dit où sont les terrains, les joueurs disent ce qu'ils valent.
- L'unicité est garantie par la base, et pas seulement par le code.

## Dans le code

- `SandSpot_Back/Application/Services/ReviewService.cs`
- `SandSpot_Back/create.sql` (table `review`), `SandSpot_Back/patches/001_review_zone.sql`
- `SandSpot_Front/src/app/zone-reviews/`
