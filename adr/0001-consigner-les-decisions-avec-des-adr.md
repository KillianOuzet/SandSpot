# ADR-0001 — Consigner les décisions d'architecture avec des ADR

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #44

## Contexte

Le module *Architecture de l'information* attend que chaque choix de conception soit justifié
à la soutenance. Les raisons d'un choix ne se lisent pas dans le code. Elles se trouvaient
dans des commentaires, dans des messages de PR et dans la mémoire de chacun, puis se perdaient.
Le document de conception initial (`PROJET_BeachVolley.pdf`) est en partie dépassé : son MCD
et son script SQL ne correspondent plus au schéma réel.

## Décision

Chaque décision importante d'architecture ou d'implémentation est consignée dans un
**Architecture Decision Record** (ADR), un fichier Markdown court dans le dossier `adr/` à la
racine du dépôt.

- Un fichier par décision, numéroté (`0007-titre.md`), rédigé en français à partir de [modele.md](modele.md).
- Un ADR n'est pas réécrit quand la décision change : on en écrit un nouveau, et l'ancien passe
  au statut « Remplacé par ADR-XXXX ». L'historique du raisonnement reste lisible.
- Un ADR peut être « Proposé » : la décision est prise, mais pas encore mise en œuvre.
- L'ADR est ajouté dans la PR de la fonctionnalité concernée, et l'index [README.md](README.md) est mis à jour.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Un seul gros document de conception | Il vieillit mal (c'est arrivé au PDF initial) et on ne sait pas quand chaque choix a été fait. |
| Wiki GitHub | Il est séparé du code, donc il n'est pas relu dans les PR et n'est pas versionné avec la branche. |
| Seulement des commentaires dans le code | Ils expliquent le *comment* local, rarement les alternatives écartées. |

## Conséquences

- **Positives** : la préparation de la soutenance est déjà faite au fil du projet, un nouveau
  membre comprend vite pourquoi le code est ainsi, et les limites sont écrites noir sur blanc.
- **Négatives / limites** : il faut penser à écrire l'ADR. Il doit rester court, sinon personne ne le lit.

## Pour la soutenance

- Les ADR sont la trace écrite de notre *architecture de l'information* : on documente le
  pourquoi, pas seulement le quoi.
- Ils montrent aussi les limites assumées (JWT dans le `localStorage`, tuiles OSM…),
  ce qui vaut mieux que de les découvrir pendant les questions.
