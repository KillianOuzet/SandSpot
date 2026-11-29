import { ALL_LEVELS_ID, Alert } from './models/alert.model';

export type TimeSlot = 'Matin' | 'Après-midi' | 'Soir';

/** Critères de filtrage de la liste des alertes (mêmes paramètres que la future route API). */
export interface AlertCriteria {
  lat: number;
  lng: number;
  radiusKm: number;
  days: readonly string[]; // jours au format AAAA-MM-JJ ; vide = les 7 prochains jours
  slots: readonly TimeSlot[]; // vide = toute la journée
  ball: boolean;
  net: boolean;
  freeSpotsOnly: boolean;
  levelId: number | null;
}

export interface FilteredAlert extends Alert {
  distanceKm: number;
}

/** Jour local au format AAAA-MM-JJ (sans passer par l'UTC, qui décalerait la date le soir). */
export function toIsoDay(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function slotOf(date: Date): TimeSlot {
  const h = date.getHours();
  if (h < 12) return 'Matin';
  if (h < 18) return 'Après-midi';
  return 'Soir';
}

/** Distance à vol d'oiseau entre deux points GPS (formule de haversine), en km. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Filtrage côté client des alertes des 7 prochains jours renvoyées par GET /api/alerts.
 * Le volume est faible (une semaine d'alertes) ; si besoin, ces critères pourront passer côté back (PostGIS pour le rayon).
 */
export function filterAlerts(alerts: Alert[], c: AlertCriteria): FilteredAlert[] {
  const now = new Date();
  const lastDay = new Date(now);
  lastDay.setDate(now.getDate() + 6);
  const lastIso = toIsoDay(lastDay);

  return alerts
    .map((a) => ({ ...a, distanceKm: distanceKm(c.lat, c.lng, a.latitude, a.longitude) }))
    .filter((a) => {
      const day = toIsoDay(a.dateTime);
      if (a.distanceKm > c.radiusKm) return false;
      if (a.dateTime < now || day > lastIso) return false; // alertes à venir, sur 7 jours
      if (c.days.length > 0 && !c.days.includes(day)) return false;
      if (c.slots.length > 0 && !c.slots.includes(slotOf(a.dateTime))) return false;
      if (c.ball && !a.ball) return false;
      if (c.net && !a.net) return false;
      if (c.freeSpotsOnly && a.players >= a.maxPlayers) return false;
      // Une alerte « Tous niveaux » convient à tout le monde
      if (c.levelId !== null && a.levelId !== c.levelId && a.levelId !== ALL_LEVELS_ID) return false;
      return true;
    })
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
}
