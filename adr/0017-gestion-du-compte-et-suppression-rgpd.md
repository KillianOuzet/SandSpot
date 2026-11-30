# ADR-0017 — Gestion du compte : changements sensibles protégés et vraie suppression des données

- **Statut** : Accepté
- **Date** : 2026-11-30
- **Issue / PR** : #3 (#42)

## Contexte

La page Profil permet de voir ses statistiques, de modifier son pseudo, son email et son mot de
passe, et de **supprimer son compte**. Le RGPD impose le **droit à l'effacement** (article 17).
Mais un compte supprimé peut organiser des alertes auxquelles d'autres joueurs se sont
inscrits : les supprimer leur ferait perdre leur partie.

Nous avons aussi décidé **de ne pas laisser les utilisateurs ajouter des terrains** (la
modération serait trop lourde) : les terrains viennent uniquement de l'Open Data, et le profil
n'affiche donc pas de statistique « terrains ajoutés ».

## Décision

- **Routes sur `/api/users/me`** (`GET`, `PUT`, `DELETE`) : l'utilisateur est toujours celui du
  JWT, jamais un id passé dans l'URL. On ne peut donc pas agir sur le compte de quelqu'un d'autre.
- **Changements sensibles** : changer l'email ou le mot de passe demande le **mot de passe
  actuel**, pour qu'un token volé ne suffise pas à prendre le compte. Après une modification,
  l'API renvoie un **nouveau JWT**, puisque l'email et le pseudo qu'il contient ont pu changer.
- **Suppression**, confirmée par le mot de passe, en **une transaction** :
  1. les alertes **à venir** dont l'utilisateur est le seul inscrit sont supprimées (sans lui,
     elles n'ont plus d'organisateur ni de joueur) ;
  2. la ligne `user` est **réellement supprimée**. La base fait le reste :
     - inscriptions, messages et avis : supprimés (`ON DELETE CASCADE`) ;
     - les autres alertes qu'il organisait : **conservées pour leurs joueurs**, avec
       `creator_id` à `NULL` (`ON DELETE SET NULL`). Elles s'affichent « Organisé par un
       utilisateur supprimé ».
- « Membre depuis » vient de la colonne `user.created_at`. Les statistiques sont calculées par la
  base (`COUNT`), et les alertes que l'utilisateur organise ne sont pas comptées dans « groupes
  rejoints ».

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Suppression en cascade de toutes ses alertes | Les autres joueurs perdraient des parties prévues, alors qu'ils n'ont rien demandé. |
| Faux compte « Utilisateur supprimé » (email et pseudo remplacés) | La ligne survit : risque de garder des restes de données personnelles, et contraintes `NOT NULL` à contourner. |
| Suppression « douce » (`deleted_at`) | Les données restent en base : ce n'est pas un effacement au sens du RGPD. |
| Laisser les utilisateurs ajouter des terrains | Doublons, faux terrains, modération : trop de gestion pour l'équipe. |

## Conséquences

- **Positives** : effacement réel de toutes les données personnelles, sans pénaliser les autres
  joueurs. La base garantit l'atomicité et les cascades.
- **Négatives / limites** :
  - une alerte anonymisée n'a plus d'organisateur : seul un admin peut la modifier ou l'annuler ;
  - le JWT d'un compte supprimé reste techniquement valable jusqu'à son expiration (2 h au plus,
    [ADR-0007](0007-authentification-jwt-et-bcrypt.md)). Le front se déconnecte tout de suite ;
  - les alertes passées dont il était le seul inscrit sont conservées, anonymisées.

## Pour la soutenance

- Droit à l'effacement : on supprime vraiment, et on n'anonymise que ce qui appartient aussi aux
  autres (l'alerte où ils sont inscrits).
- Les règles de suppression sont écrites dans le schéma (`CASCADE` / `SET NULL`) : elles
  s'appliquent même si un développeur oublie un cas dans le code.

## Dans le code

- `SandSpot_Back/Application/Services/UserService.cs`, `SandSpot_Back/API/Controllers/UsersController.cs`
- `SandSpot_Back/create.sql` (`user.created_at`, `alert.creator_id`), `SandSpot_Back/patches/003_user_profile.sql`
- `SandSpot_Front/src/app/profile/`, `SandSpot_Front/src/app/core/user.ts`
