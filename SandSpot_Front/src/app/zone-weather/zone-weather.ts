import { Component, computed, input, linkedSignal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import {
  DailyWeather,
  HourlyWeather,
  WeatherLook,
  ZoneWeather as ZoneWeatherData,
  clockOf,
  foreignOffsetLabel,
  shortDayLabel,
  weatherLook,
  zoneClockNow,
  zoneDateNow,
  zoneOffsetSeconds,
  zoneWeatherUrl,
} from '../core/weather';
import { SunsetIcon } from '../sunset-icon/sunset-icon';

// Seuils d'alerte pour le beach-volley : au-delà, le ballon (léger) est dévié et le jeu devient difficile
const GUSTS_WARNING_KMH = 40;
const RAIN_WARNING_PERCENT = 50;

// Aujourd'hui : créneaux après l'heure actuelle, espacés de 2 h
const FORECAST_SLOTS = 4;
const SLOT_STEP = 2;

// Autres jours : mêmes créneaux pour tous les jours (comparaison facile), et alertes calculées
// sur les heures où l'on joue plutôt que sur la nuit
const DAY_SLOT_HOURS = [10, 13, 16, 19];
const PLAY_START_HOUR = 9;
const PLAY_END_HOUR = 21;

interface Slot {
  hour: string; // "16h"
  look: WeatherLook;
  temperature: number | null;
  rain: number | null;
}

interface DayChip {
  index: number;
  label: string; // "Auj." ou "Lun. 30"
  fullLabel: string; // pour les lecteurs d'écran
  isMatchDay: boolean; // jour de la partie (détail d'une alerte)
}

/** Météo à l'heure d'une partie (détail d'une alerte). */
interface MatchWeather {
  hour: string; // "18h"
  look: WeatherLook;
  temperature: number | null;
  gusts: number | null;
  rain: number | null;
}

interface WeatherView {
  isToday: boolean;
  look: WeatherLook;
  temperature: number | null; // température actuelle (aujourd'hui seulement)
  min: number | null;
  max: number | null;
  wind: string;
  rain: number | null;
  slots: Slot[];
  sunset: string | null; // "17h04"
  afterSunset: boolean; // le soleil est déjà couché (aujourd'hui seulement)
  warnings: string[];
}

/**
 * Météo d'un terrain : aujourd'hui en détail (maintenant, prochaines heures), et les jours suivants
 * en résumé pour préparer une partie à l'avance. Tous les jours arrivent dans la même réponse :
 * changer de jour ne refait aucune requête.
 */
@Component({
  selector: 'app-zone-weather',
  imports: [SunsetIcon],
  templateUrl: './zone-weather.html',
  styleUrl: './zone-weather.css',
})
export class ZoneWeather {
  zoneId = input.required<number>();

  /**
   * Moment d'une partie (détail d'une alerte) : la météo s'ouvre sur ce jour et met en avant
   * cette heure. Sans valeur (détail d'un terrain), on ouvre sur aujourd'hui.
   */
  focusAt = input<Date | null>(null);

  // Requête relancée automatiquement quand on clique sur un autre terrain ; la précédente est annulée.
  // L'API renvoie Cache-Control: max-age=900 : revenir sur un terrain déjà vu ne refait pas d'appel réseau.
  protected readonly weather = httpResource<ZoneWeatherData>(() => zoneWeatherUrl(this.zoneId()));

  private readonly offset = computed(() =>
    this.weather.hasValue() ? zoneOffsetSeconds(this.weather.value()) : 0,
  );

  // Date et heure de la partie dans le fuseau du terrain (l'alerte est un instant absolu)
  private readonly focus = computed(() => {
    const at = this.focusAt();
    if (!at) return null;
    const local = new Date(at.getTime() + this.offset() * 1000).toISOString();
    const hour = Number(local.substring(11, 13));
    const minutes = local.substring(14, 16);
    // Libellé à l'heure exacte de l'alerte ("14h30"), la météo étant celle de l'heure pleine (14h)
    const label = `${hour}h${minutes === '00' ? '' : minutes}`;
    return { date: local.substring(0, 10), hour, label };
  });

  // Jours à afficher, à partir d'aujourd'hui sur le terrain. Une réponse d'un ancien format (sans
  // `days`, encore dans le cache du navigateur après une mise à jour) donne une liste vide.
  private readonly days = computed<DailyWeather[]>(() => {
    if (!this.weather.hasValue() || !Array.isArray(this.weather.value().days)) return [];
    const today = zoneDateNow(this.offset());
    return this.weather.value().days.filter((d) => d.date >= today && d.hours.length > 0);
  });

  // Jour affiché : celui de la partie s'il est dans les prévisions, sinon aujourd'hui.
  // Revient à ce choix par défaut quand le terrain ou les données changent.
  protected readonly selectedIndex = linkedSignal({
    source: () => ({ zone: this.zoneId(), days: this.days(), focusDate: this.focus()?.date }),
    computation: ({ days, focusDate }) => {
      const index = focusDate ? days.findIndex((d) => d.date === focusDate) : -1;
      return index >= 0 ? index : 0;
    },
  });

  /** Météo à l'heure de la partie, quand le jour affiché est celui de la partie. */
  protected readonly match = computed<MatchWeather | null>(() => {
    const focus = this.focus();
    const day = this.days()[this.selectedIndex()];
    if (!focus || !day || day.date !== focus.date) return null;
    const hour = day.hours.find((h) => Number(clockOf(h.time).substring(0, 2)) === focus.hour);
    if (!hour) return null;
    const slot = slotMaker(day)(hour);
    return { ...slot, hour: focus.label, gusts: round(hour.windGusts) };
  });

  /** Partie trop lointaine pour avoir des prévisions : on l'explique plutôt que de ne rien dire. */
  protected readonly tooFar = computed(() => {
    const focus = this.focus();
    const days = this.days();
    return !!focus && days.length > 0 && focus.date > days[days.length - 1].date;
  });

  protected readonly chips = computed<DayChip[]>(() => {
    const today = zoneDateNow(this.offset());
    return this.days().map((d, index) => ({
      index,
      label: d.date === today ? 'Auj.' : shortDayLabel(d.date),
      isMatchDay: d.date === this.focus()?.date,
      fullLabel: d.date === today ? "Aujourd'hui" : shortDayLabel(d.date),
    }));
  });

  protected readonly view = computed<WeatherView | null>(() => {
    const day = this.days()[this.selectedIndex()];
    if (!day) return null;
    return day.date === zoneDateNow(this.offset())
      ? todayView(day, zoneClockNow(this.offset()))
      : otherDayView(day);
  });

  protected readonly offsetLabel = computed(() =>
    this.weather.hasValue() ? foreignOffsetLabel(this.offset()) : null,
  );

  protected readonly source = computed(() =>
    this.weather.hasValue() ? this.weather.value().source : '',
  );
}

/** Aujourd'hui : conditions de l'heure en cours, puis les prochaines heures. */
function todayView(day: DailyWeather, now: string): WeatherView {
  const hours = day.hours;
  const toSlot = slotMaker(day);

  // Créneau de l'heure en cours (à défaut, le premier de la journée)
  const currentIndex = Math.max(
    0,
    hours.findIndex((h) => clockOf(h.time).substring(0, 2) === now.substring(0, 2)),
  );
  const current = hours[currentIndex];

  const slots: Slot[] = [];
  for (
    let i = currentIndex + SLOT_STEP;
    i < hours.length && slots.length < FORECAST_SLOTS;
    i += SLOT_STEP
  ) {
    slots.push(toSlot(hours[i]));
  }

  const sunset = day.sunset ? clockOf(day.sunset) : null;
  const nowSlot = toSlot(current);

  return {
    isToday: true,
    look: nowSlot.look,
    temperature: nowSlot.temperature,
    min: round(day.temperatureMin),
    max: round(day.temperatureMax),
    wind: `Vent ${round(current.windSpeed) ?? '–'} km/h · rafales ${round(current.windGusts) ?? '–'} km/h`,
    rain: current.precipitationProbability,
    slots,
    sunset: sunset ? sunset.replace(':', 'h') : null,
    afterSunset: sunset !== null && now >= sunset,
    // Les alertes ne portent que sur ce qu'il reste de la journée
    warnings: warningsFor(hours.slice(currentIndex)),
  };
}

/** Autre jour : résumé de la journée et créneaux fixes, pour préparer une partie à l'avance. */
function otherDayView(day: DailyWeather): WeatherView {
  const toSlot = slotMaker(day);
  const hourOf = (h: HourlyWeather) => Number(clockOf(h.time).substring(0, 2));

  const playHours = day.hours.filter((h) => {
    const hour = hourOf(h);
    return hour >= PLAY_START_HOUR && hour <= PLAY_END_HOUR;
  });
  const maxGusts = maxOf(playHours.map((h) => h.windGusts));
  const maxRain = maxOf(playHours.map((h) => h.precipitationProbability));

  return {
    isToday: false,
    look: weatherLook(day.weatherCode, false),
    temperature: null,
    min: round(day.temperatureMin),
    max: round(day.temperatureMax),
    wind: `Rafales jusqu'à ${maxGusts === null ? '–' : Math.round(maxGusts)} km/h`,
    rain: maxRain,
    slots: day.hours.filter((h) => DAY_SLOT_HOURS.includes(hourOf(h))).map(toSlot),
    sunset: day.sunset ? clockOf(day.sunset).replace(':', 'h') : null,
    afterSunset: false,
    warnings: warningsFor(playHours),
  };
}

/** Transforme une heure en créneau affichable ; la nuit (hors lever/coucher) s'affiche avec une lune. */
function slotMaker(day: DailyWeather): (h: HourlyWeather) => Slot {
  const sunrise = day.sunrise ? clockOf(day.sunrise) : null;
  const sunset = day.sunset ? clockOf(day.sunset) : null;
  const isNightAt = (clock: string) =>
    (sunrise !== null && clock < sunrise) || (sunset !== null && clock >= sunset);

  return (h) => {
    const clock = clockOf(h.time);
    return {
      hour: `${Number(clock.substring(0, 2))}h`,
      look: weatherLook(h.weatherCode, isNightAt(clock)),
      temperature: round(h.temperature),
      rain: h.precipitationProbability,
    };
  };
}

function warningsFor(hours: HourlyWeather[]): string[] {
  const maxGusts = maxOf(hours.map((h) => h.windGusts)) ?? 0;
  const maxRain = maxOf(hours.map((h) => h.precipitationProbability)) ?? 0;
  const warnings: string[] = [];
  if (maxGusts >= GUSTS_WARNING_KMH) {
    warnings.push(`Rafales jusqu'à ${Math.round(maxGusts)} km/h : jeu difficile`);
  }
  if (maxRain >= RAIN_WARNING_PERCENT) {
    warnings.push(`Risque de pluie jusqu'à ${maxRain} %`);
  }
  return warnings;
}

function maxOf(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length > 0 ? Math.max(...known) : null;
}

function round(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}
