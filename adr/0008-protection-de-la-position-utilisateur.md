# ADR-0008 — La position de l'utilisateur ne quitte pas son navigateur

- **Statut** : Accepté
- **Date** : 2026-11-26
- **Issue / PR** : #25 (#33), #34 (#35)

## Contexte

Pour proposer les alertes « à proximité », l'application peut utiliser la géolocalisation du
navigateur. Une position GPS est une **donnée personnelle sensible** (RGPD) : elle révèle un
domicile, un lieu de travail, des habitudes. Dans une application de rencontre entre inconnus,
une fuite de position peut aussi poser un problème de sécurité physique.

## Décision

Ces règles sont non négociables :

1. **Demande explicite** : la position n'est demandée qu'au clic sur « Ma position »
   (`MapStateService.locateMe()`), jamais au chargement, et en précision basse
   (`enableHighAccuracy: false`). En cas de refus, le rayon part du centre de la carte.
2. **Elle reste dans le navigateur** : la position exacte ne vit que dans un signal en mémoire de
   l'onglet (`reference`). Jamais de `localStorage`, `sessionStorage` ni cookie.
3. **Elle est arrondie avant tout usage partagé** : `coarsen()` garde 2 décimales (environ 1 km),
   ce qui suffit pour un rayon de 5 à 50 km et reste trop imprécis pour situer un domicile. Les
   coordonnées exactes ne servent qu'à l'affichage local (point bleu, cercle du rayon).
4. **Elle n'est jamais stockée côté serveur** : aucune colonne de position liée à un utilisateur,
   aucun historique, aucun log de l'URL sur les routes qui reçoivent `lat`/`lng`.
5. **Elle n'est jamais exposée à un autre utilisateur** :
   - une alerte est rattachée à un **terrain** (donnée publique), jamais à la position de son créateur ;
   - l'API ne calcule de distances qu'entre le demandeur et des **terrains publics**, jamais entre
     deux utilisateurs (sinon trois mesures suffiraient à retrouver quelqu'un : trilatération) ;
   - pas de « joueurs autour de moi », pas de position dans le chat ni sur le profil.
6. La météo n'est demandée à Open-Meteo qu'avec la position du **terrain** ([ADR-0012](0012-meteo-open-meteo-avec-cache.md)).

Aujourd'hui, le filtrage des alertes par rayon se fait entièrement dans le navigateur
([ADR-0014](0014-carte-leaflet-et-filtres-cote-client.md)) : même arrondie, la position n'est pas
envoyée pour ce filtre.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Géolocaliser dès l'ouverture de la carte | Intrusif, contraire au principe de minimisation, et beaucoup d'utilisateurs refusent par réflexe. |
| Enregistrer la dernière position dans le profil | Pratique, mais c'est un historique de positions : une donnée sensible à protéger sans réel besoin. |
| Afficher la distance entre joueurs | Permettrait de localiser une personne par trilatération. |

## Conséquences

- **Positives** : la conformité RGPD repose sur la conception même (*privacy by design*) et non
  sur une promesse. Une fuite de notre base ne contiendrait aucune position d'utilisateur.
- **Négatives / limites** :
  - le point de référence est perdu en rechargeant la page (il faut recliquer sur « Ma position ») ;
  - les tuiles de la carte viennent des serveurs d'OpenStreetMap, qui voient la zone consultée.
    C'est à mentionner dans la page de confidentialité.

## Pour la soutenance

- Minimisation : on demande la position seulement quand c'est utile, on l'arrondit, et on ne la
  garde pas.
- Aucune alerte ni aucun calcul ne relie deux utilisateurs par leur position : la position est
  toujours comparée à un terrain public.

## Dans le code

- `SandSpot_Front/src/app/core/location-privacy.ts` (`coarsen`)
- `SandSpot_Front/src/app/core/map-state.ts` (`locateMe`, `reference`)
- `SandSpot_Front/src/app/sidebar/sidebar.ts`
