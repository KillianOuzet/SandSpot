# ADR-0012 — Météo des terrains via Open-Meteo, passée par notre API et mise en cache

- **Statut** : Accepté
- **Date** : 2026-11-29
- **Issue / PR** : #20 (#39)

## Contexte

Au beach-volley, le vent et la pluie décident de la partie : afficher la météo d'un terrain
(et celle du créneau d'une alerte) aide à choisir. Il fallait une source gratuite, utilisable
sans clé, qui couvre aussi les DOM, et éviter de multiplier les appels.

## Décision

- Fournisseur : **Open-Meteo** (gratuit sans clé pour un usage non commercial, licence CC BY 4.0,
  attribution affichée). Le mode « best match » combine les meilleurs modèles disponibles pour le
  lieu, dont ceux de Météo-France, et fournit aussi la probabilité de pluie et l'indice UV.
- **Le front n'appelle jamais Open-Meteo directement.** Il passe par `GET /api/zones/{id}/weather`.
  L'API n'envoie à Open-Meteo que la **position du terrain**, une donnée publique.
- **5 jours**, heure par heure (au-delà, les prévisions de vent et de pluie sont trop incertaines),
  en **un seul appel** : changer de jour dans l'interface ne refait aucune requête.
- `timezone=auto` : les heures et les journées sont celles du fuseau du terrain (Réunion,
  Guadeloupe…), pas celles de Paris.
- Deux niveaux de cache :
  - **serveur** : `IMemoryCache` **1 h par terrain** (Open-Meteo se met à jour environ toutes les
    heures), invalidé au changement de jour dans le fuseau du terrain. Tous les utilisateurs qui
    consultent le même terrain partagent un seul appel ;
  - **navigateur** : `Cache-Control` de **15 min** (`[ResponseCache]`), qui évite de rappeler
    notre API en rouvrant la même fiche.
- Panne du fournisseur : réponse **503**. Le front affiche « météo indisponible » sans casser la
  fiche du terrain.
- Le fournisseur est derrière l'interface `IWeatherProvider` : on peut en changer sans toucher au métier.

## Alternatives envisagées

| Option | Pourquoi elle n'a pas été retenue |
|---|---|
| Appel direct depuis le navigateur | Pas de cache partagé entre utilisateurs, et le fournisseur verrait l'adresse IP de chaque visiteur. |
| OpenWeatherMap, Météo-France API | Clé d'API obligatoire (secret à gérer) et quotas plus serrés. |
| Importer la météo en base comme l'Open Data | Donnée qui change toutes les heures : on mettrait à jour un millier de terrains pour n'en consulter que quelques-uns. |

## Conséquences

- **Positives** : peu d'appels externes grâce aux deux niveaux de cache (éco-conception), aucune
  clé à protéger, l'IP des visiteurs ne part pas chez un tiers, et l'appli reste utilisable si la
  météo est en panne.
- **Négatives / limites** : le cache mémoire est perdu au redémarrage de l'API et n'est pas
  partagé entre plusieurs instances (un cache distribué serait nécessaire pour monter en charge).
  La météo peut avoir jusqu'à 1 h de retard.

## Pour la soutenance

- On ne fait l'appel que si personne ne l'a fait dans l'heure, et chaque appel sert à tous les
  utilisateurs du même terrain.
- Seule la position publique du terrain est envoyée à un tiers, jamais celle de l'utilisateur.

## Dans le code

- `SandSpot_Back/Application/Services/MetierWeather.cs`
- `SandSpot_Back/Infrastructure/Weather/OpenMeteoWeatherProvider.cs`
- `SandSpot_Back/API/Controllers/ZonesController.cs` (`GetZoneWeather`)
- `SandSpot_Front/src/app/core/weather.ts`, `SandSpot_Front/src/app/zone-weather/`
