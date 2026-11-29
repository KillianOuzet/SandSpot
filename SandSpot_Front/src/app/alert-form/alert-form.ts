import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AlertEditorService, AlertEditorState } from '../core/alert-editor';
import { AlertService } from '../core/alert';
import { Zone, ZoneService } from '../core/zone';
import { toIsoDay } from '../core/alert-filters';
import { NetIcon } from '../net-icon/net-icon';
import {
  ALL_LEVELS_ID,
  DESCRIPTION_MAX_LENGTH,
  LEVELS,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from '../core/models/alert.model';

// Ordre de la maquette : « Tous niveaux » en premier, c'est le choix par défaut
const LEVEL_ORDER = [ALL_LEVELS_ID, 1, 2, 3];

// Une partie se prévoit rarement plus d'un mois à l'avance
const MAX_DAYS_AHEAD = 30;

/**
 * Modale de création et de modification d'une alerte (maquette, écrans 7 à 9).
 * - Création depuis un terrain : le lieu est figé.
 * - Création depuis le bouton flottant : le lieu se cherche parmi les terrains référencés,
 *   jamais prérempli avec la position GPS de l'utilisateur.
 * - Modification : le lieu et la date sont figés, les places ne descendent pas sous le nombre d'inscrits.
 */
@Component({
  imports: [NetIcon],
  selector: 'app-alert-form',
  styleUrl: './alert-form.css',
  templateUrl: './alert-form.html',
})
export class AlertForm implements OnInit {
  private editor = inject(AlertEditorService);
  private alertService = inject(AlertService);
  private zoneService = inject(ZoneService);

  /** Mode de la modale, fourni par App à partir de AlertEditorService. */
  config = input.required<AlertEditorState>();

  protected readonly levels = LEVEL_ORDER.map((id) => LEVELS.find((l) => l.id === id)!);
  protected readonly maxPlayersLimit = MAX_PLAYERS;
  protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;
  protected readonly minDay = toIsoDay(new Date());
  protected readonly maxDay = toIsoDay(addDays(new Date(), MAX_DAYS_AHEAD));

  protected readonly isEdit = computed(() => this.config().mode === 'edit');
  private readonly editedAlert = computed(() => {
    const c = this.config();
    return c.mode === 'edit' ? c.alert : null;
  });

  // --- Champs du formulaire ---
  protected readonly zone = signal<Zone | null>(null);
  protected readonly zoneQuery = signal('');
  protected readonly day = signal(toIsoDay(addDays(new Date(), 1)));
  protected readonly time = signal('18:00');
  protected readonly ball = signal(true);
  protected readonly net = signal(false);
  protected readonly levelId = signal<number>(ALL_LEVELS_ID);
  protected readonly maxPlayers = signal(4);
  protected readonly description = signal('');

  protected readonly saving = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  /** Le lieu est figé en modification et quand on part d'un terrain. */
  protected readonly zoneLocked = computed(() => {
    const c = this.config();
    return c.mode === 'edit' || c.zone !== null;
  });

  protected readonly zoneLabel = computed(() => {
    const a = this.editedAlert();
    if (a) return a.zoneName;
    return this.zone()?.name ?? '';
  });

  /** Recherche parmi les terrains déjà chargés pour la carte : aucun appel réseau supplémentaire. */
  protected readonly zoneResults = computed(() => {
    const q = normalize(this.zoneQuery().trim());
    if (q.length < 2) return [];
    return this.zoneService
      .zones()
      .filter((z) => normalize(`${z.name} ${z.city}`).includes(q))
      .slice(0, 5);
  });

  /** Minimum de places : le nombre de joueurs déjà inscrits (au moins 2). */
  protected readonly minPlayers = computed(() =>
    Math.max(MIN_PLAYERS, this.editedAlert()?.players ?? 1),
  );

  protected readonly dateTime = computed(() => new Date(`${this.day()}T${this.time()}`));

  protected readonly dateError = computed(() => {
    if (this.isEdit()) return null;
    const d = this.dateTime();
    if (isNaN(d.getTime())) return 'Choisis une date et une heure.';
    if (d <= new Date()) return "L'alerte doit être dans le futur.";
    return null;
  });

  protected readonly canSubmit = computed(
    () => !this.saving() && (this.isEdit() || (this.zone() !== null && this.dateError() === null)),
  );

  ngOnInit() {
    const c = this.config();
    if (c.mode === 'create') {
      this.zone.set(c.zone);
      return;
    }
    // Préremplissage avec l'alerte existante
    const a = c.alert;
    this.day.set(toIsoDay(a.dateTime));
    this.time.set(
      `${String(a.dateTime.getHours()).padStart(2, '0')}:${String(a.dateTime.getMinutes()).padStart(2, '0')}`,
    );
    this.ball.set(a.ball);
    this.net.set(a.net);
    this.levelId.set(a.levelId);
    this.maxPlayers.set(a.maxPlayers);
    this.description.set(a.description ?? '');
  }

  protected chooseZone(zone: Zone) {
    this.zone.set(zone);
    this.zoneQuery.set('');
  }

  protected clearZone() {
    this.zone.set(null);
  }

  protected stepPlayers(delta: number) {
    const next = this.maxPlayers() + delta;
    if (next >= this.minPlayers() && next <= MAX_PLAYERS) this.maxPlayers.set(next);
  }

  protected formatDay(iso: string): string {
    return new Date(`${iso}T12:00`).toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  protected close() {
    this.editor.close();
  }

  protected submit() {
    if (!this.canSubmit()) return;

    this.saving.set(true);
    this.errorMessage.set(null);

    const common = {
      levelId: this.levelId(),
      maxPlayers: this.maxPlayers(),
      ball: this.ball(),
      net: this.net(),
      description: this.description().trim() || null,
    };

    const edited = this.editedAlert();
    const request$ = edited
      ? this.alertService.update(edited.id, common)
      : this.alertService.create({
          ...common,
          zoneId: this.zone()!.id,
          dateTime: this.dateTime().toISOString(), // UTC : le serveur stocke en timestamptz
        });

    request$.subscribe({
      next: () => this.editor.close(),
      error: (err) => this.fail(err),
    });
  }

  /** « Annuler l'alerte » : supprime l'alerte, après confirmation. */
  protected remove() {
    const edited = this.editedAlert();
    if (!edited) return;
    if (!this.confirmingDelete()) {
      this.confirmingDelete.set(true);
      return;
    }

    this.saving.set(true);
    this.alertService.delete(edited.id).subscribe({
      next: () => this.editor.close(),
      error: (err) => this.fail(err),
    });
  }

  private fail(err: unknown) {
    this.saving.set(false);
    this.confirmingDelete.set(false);
    const apiMessage = err instanceof HttpErrorResponse ? err.error?.error : null;
    this.errorMessage.set(apiMessage ?? 'Une erreur est survenue, réessaie dans un instant.');
  }
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Recherche insensible à la casse et aux accents (« chatelaillon » trouve « Châtelaillon »). */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
