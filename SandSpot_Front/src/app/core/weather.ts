/**
 * Météo d'un terrain, servie par notre API (GET /api/zones/{id}/weather), qui interroge Open-Meteo
 * et garde le résultat en cache. Le front n'appelle jamais Open-Meteo directement : le fournisseur
 * ne voit pas l'adresse IP des utilisateurs, et un seul appel sert tous ceux qui regardent ce terrain.
 */

const ZONES_API = 'https://localhost:7285/api/zones';

export function zoneWeatherUrl(zoneId: number): string {
  return `${ZONES_API}/${zoneId}/weather`;
}

/**
 * Prévisions d'un terrain sur les prochains jours (aujourd'hui en premier).
 * Dates en heure locale du terrain, sans décalage : "2026-11-29T14:00:00".
 * Un terrain en Guadeloupe affiche donc l'heure de Guadeloupe, celle des joueurs sur place.
 */
export interface ZoneWeather {
  timeZone: string; // ex. "America/Guadeloupe"
  utcOffsetSeconds: number; // ex. -14400 pour UTC−4
  days: DailyWeather[];
  fetchedAt: string;
  source: string; // attribution obligatoire (licence CC BY 4.0)
}

export interface DailyWeather {
  date: string; // "2026-11-29"
  sunrise: string | null;
  sunset: string | null;
  temperatureMin: number | null;
  temperatureMax: number | null;
  weatherCode: number | null; // temps le plus marquant de la journée
  hours: HourlyWeather[];
}

export interface HourlyWeather {
  time: string;
  temperature: number | null; // °C
  precipitationProbability: number | null; // %
  precipitation: number | null; // mm
  weatherCode: number | null; // code WMO
  windSpeed: number | null; // km/h
  windGusts: number | null; // km/h
  uvIndex: number | null;
}

export interface WeatherLook {
  icon: string;
  label: string;
}

/**
 * Traduit un code météo WMO (norme de l'Organisation météorologique mondiale) en icône et libellé.
 * La nuit, ciel clair et peu nuageux s'affichent avec une lune.
 */
export function weatherLook(code: number | null, night: boolean): WeatherLook {
  switch (code) {
    case 0:
      return { icon: night ? '🌙' : '☀️', label: 'Ciel dégagé' };
    case 1:
      return { icon: night ? '🌙' : '🌤️', label: 'Peu nuageux' };
    case 2:
      return { icon: night ? '☁️' : '⛅', label: 'Partiellement nuageux' };
    case 3:
      return { icon: '☁️', label: 'Couvert' };
    case 45:
    case 48:
      return { icon: '🌫️', label: 'Brouillard' };
    case 51:
    case 53:
    case 55:
      return { icon: '🌦️', label: 'Bruine' };
    case 56:
    case 57:
    case 66:
    case 67:
      return { icon: '🌧️', label: 'Pluie verglaçante' };
    case 61:
      return { icon: '🌧️', label: 'Pluie faible' };
    case 63:
      return { icon: '🌧️', label: 'Pluie' };
    case 65:
      return { icon: '🌧️', label: 'Forte pluie' };
    case 71:
    case 73:
    case 75:
    case 77:
      return { icon: '❄️', label: 'Neige' };
    case 80:
    case 81:
    case 82:
      return { icon: '🌦️', label: 'Averses' };
    case 85:
    case 86:
      return { icon: '🌨️', label: 'Averses de neige' };
    case 95:
      return { icon: '⛈️', label: 'Orage' };
    case 96:
    case 99:
      return { icon: '⛈️', label: 'Orage avec grêle' };
    default:
      return { icon: '🌡️', label: 'Conditions inconnues' };
  }
}

/** "2026-11-29T17:04:00" → "17:04" (comparable directement entre chaînes). */
export function clockOf(isoLocal: string): string {
  return isoLocal.substring(11, 16);
}

/** Décalage UTC du navigateur, en secondes (3600 en hiver à Paris). */
function browserOffsetSeconds(): number {
  return -new Date().getTimezoneOffset() * 60;
}

/**
 * Décalage du terrain, ou celui du navigateur si la réponse n'en contient pas de valide.
 * Cas réel : une réponse mise en cache par le navigateur (max-age 15 min) avant une mise à jour
 * de l'API peut ne pas avoir ce champ. On affiche alors l'heure du navigateur plutôt que de planter.
 */
export function zoneOffsetSeconds(data: Pick<ZoneWeather, 'utcOffsetSeconds'>): number {
  return Number.isFinite(data.utcOffsetSeconds) ? data.utcOffsetSeconds : browserOffsetSeconds();
}

/** Date du jour sur le terrain ("2026-11-29"), quel que soit le fuseau du navigateur. */
export function zoneDateNow(utcOffsetSeconds: number): string {
  return new Date(Date.now() + utcOffsetSeconds * 1000).toISOString().substring(0, 10);
}

/** Libellé court d'un jour pour le sélecteur : "Lun. 30". */
export function shortDayLabel(date: string): string {
  // Midi UTC : le jour de la semaine ne dépend pas du fuseau du navigateur
  const day = new Date(`${date}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(
    day,
  );
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day.getUTCDate()}`;
}

/** Heure actuelle sur le terrain ("14:05"), quel que soit le fuseau du navigateur. */
export function zoneClockNow(utcOffsetSeconds: number): string {
  return new Date(Date.now() + utcOffsetSeconds * 1000).toISOString().substring(11, 16);
}

/**
 * Mention à afficher quand le terrain n'est pas dans le même fuseau que l'utilisateur, par exemple
 * "UTC−4" pour un terrain en Guadeloupe vu depuis Paris. Renvoie null s'il est dans le même fuseau.
 * Le fuseau du navigateur ne sert qu'à cette comparaison et ne quitte pas l'appareil.
 */
export function foreignOffsetLabel(utcOffsetSeconds: number): string | null {
  if (browserOffsetSeconds() === utcOffsetSeconds) return null;

  const sign = utcOffsetSeconds < 0 ? '−' : '+';
  const minutes = Math.abs(utcOffsetSeconds) / 60;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}
