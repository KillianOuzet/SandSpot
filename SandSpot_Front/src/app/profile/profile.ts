import { Component, effect, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth';
import { UserService } from '../core/user';
import { UserProfile } from '../core/models/user.model';

/** Fenêtre ouverte par-dessus la page : modification des informations ou suppression du compte. */
type Dialog = 'edit' | 'delete' | null;

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css'],
})
export class Profile {
  readonly auth = inject(AuthService);
  private userService = inject(UserService);
  private router = inject(Router);

  readonly profile = signal<UserProfile | null>(null);
  readonly loadError = signal<string | null>(null);

  readonly dialog = signal<Dialog>(null);
  readonly saving = signal(false);
  readonly dialogError = signal<string | null>(null);

  readonly editForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(50)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(150)],
    }),
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.minLength(6)] }),
    currentPassword: new FormControl('', { nonNullable: true }),
  });

  readonly deleteForm = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.userService.getProfile().subscribe({
      next: (profile) => this.profile.set(profile),
      error: () => this.loadError.set('Impossible de charger ton profil.'),
    });

    // Déconnexion pendant qu'on est sur la page (token expiré, autre onglet…) : retour à la carte
    effect(() => {
      if (!this.auth.isLoggedIn()) this.router.navigateByUrl('/');
    });
  }

  /** « Membre depuis mars 2026 » */
  memberSince(date: Date): string {
    return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  initials(): string {
    return this.auth.initials();
  }

  // --- Modification des informations ---

  /** Le mot de passe actuel n'est demandé que si l'email ou le mot de passe change. */
  needsCurrentPassword(): boolean {
    const { email, newPassword } = this.editForm.getRawValue();
    return email.trim() !== this.profile()?.email || newPassword.length > 0;
  }

  openEdit() {
    const profile = this.profile();
    if (!profile) return;
    this.editForm.reset({ username: profile.username, email: profile.email });
    this.openDialog('edit');
  }

  saveProfile() {
    if (this.editForm.invalid || this.saving()) return;
    const { username, email, newPassword, currentPassword } = this.editForm.getRawValue();

    if (this.needsCurrentPassword() && !currentPassword) {
      this.dialogError.set(
        'Saisis ton mot de passe actuel pour changer ton email ou ton mot de passe.',
      );
      return;
    }

    this.saving.set(true);
    this.userService
      .updateProfile({
        username: username.trim(),
        email: email.trim(),
        newPassword: newPassword || null,
        currentPassword: currentPassword || null,
      })
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.closeDialog();
        },
        error: (err) => this.fail(err),
      });
  }

  // --- Suppression du compte ---

  openDelete() {
    this.deleteForm.reset();
    this.openDialog('delete');
  }

  deleteAccount() {
    if (this.deleteForm.invalid || this.saving()) return;
    this.saving.set(true);
    this.userService.deleteAccount(this.deleteForm.getRawValue().password).subscribe({
      // La déconnexion (dans UserService) déclenche le retour à la carte (cf. effect)
      next: () => this.saving.set(false),
      error: (err) => this.fail(err),
    });
  }

  logout() {
    this.auth.logout();
  }

  // --- Outils ---

  private openDialog(dialog: Dialog) {
    this.dialogError.set(null);
    this.saving.set(false);
    this.dialog.set(dialog);
  }

  closeDialog() {
    this.dialog.set(null);
    this.saving.set(false);
  }

  private fail(err: unknown) {
    this.saving.set(false);
    const message = err instanceof HttpErrorResponse ? err.error?.error : null;
    this.dialogError.set(message || 'Une erreur est survenue, réessaie plus tard.');
  }

  hasError(form: FormGroup, control: string, error: string): boolean {
    const c = form.get(control);
    return !!c && c.hasError(error) && (c.dirty || c.touched);
  }
}
