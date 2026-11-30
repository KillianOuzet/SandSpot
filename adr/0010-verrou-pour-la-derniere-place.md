# ADR-0010 — Un verrou de ligne pour éviter les surinscriptions sur la dernière place

- **Statut** : Accepté
- **Date** : 2026-11-29
- **Issue / PR** : #10 (#38)

## Contexte

Une alerte a un nombre de places limité. Quand deux joueurs cliquent « Rejoindre » au même
moment sur la dernière place, les deux requêtes peuvent lire « 3/4 » en même temps, puis
s'inscrire toutes les deux : l'alerte passe à 5/4. C'est une **situation de concurrence**
(*race condition*) classique entre une vérification et une écriture.

## Décision

`AlertService.JoinAsync` s'exécute dans une **transaction** et commence par verrouiller la ligne
de l'alerte avec `SELECT … FROM alert WHERE id = … FOR UPDATE`. La deuxième requête attend que la
première se termine, puis compte les joueurs à jour et reçoit « Cette alerte est complète ».

La transaction est exposée à la couche Application par une interface `ITransaction`
(implémentée par `EfTransaction`), pour que le service ne dépende pas d'EF Core.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Aucune protection | Surinscription possible dès qu'une alerte est populaire. |
| Verrou optimiste (colonne de version, nouvel essai en cas de conflit) | Plus complexe : il faut une colonne de plus et une logique de nouvel essai, pour un conflit rare. |
| Contrainte `CHECK` en base | Un `CHECK` ne peut pas compter les lignes d'une autre table. Il faudrait un trigger, plus opaque. |
| Niveau d'isolation `SERIALIZABLE` | Fonctionne, mais il faut gérer les échecs de sérialisation et relancer. Le verrou ne bloque que l'alerte concernée. |

## Conséquences

- **Positives** : le nombre de places est garanti même en cas de clics simultanés. Le verrou ne
  porte que sur **une ligne**, les autres alertes ne sont pas ralenties.
- **Négatives / limites** : les inscriptions à une même alerte sont traitées l'une après l'autre
  (attente de quelques millisecondes, sans conséquence à notre échelle).

## Pour la soutenance

- Exemple concret de concurrence : on sait l'expliquer avec deux requêtes qui arrivent en même
  temps, et montrer pourquoi un simple `if (players < max)` ne suffit pas.

## Dans le code

- `SandSpot_Back/Application/Services/AlertService.cs` (`JoinAsync`)
- `SandSpot_Back/Infrastructure/Repositories/AlertRepository.cs` (`GetByIdForUpdateAsync`)
- `SandSpot_Back/Application/Interfaces/ITransaction.cs`, `SandSpot_Back/Infrastructure/Data/EfTransaction.cs`
