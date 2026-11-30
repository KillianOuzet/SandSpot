import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, tap } from 'rxjs';
import { AuthService } from './auth';
import { UpdateProfilePayload, UserProfile, UserProfileJson } from './models/user.model';

/**
 * Compte de l'utilisateur connecté (page Profil).
 * Toutes les routes portent sur « /users/me » : l'API identifie l'utilisateur par son JWT.
 */
@Injectable({
  providedIn: 'root',
})
export class UserService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private apiUrl = 'https://localhost:7285/api/users/me';

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfileJson>(this.apiUrl).pipe(map(toProfile));
  }

  /** Modifie le profil puis enregistre le nouveau JWT renvoyé par l'API. */
  updateProfile(payload: UpdateProfilePayload): Observable<UserProfile> {
    return this.http.put<{ token: string; profile: UserProfileJson }>(this.apiUrl, payload).pipe(
      tap((res) => this.auth.setToken(res.token)),
      map((res) => toProfile(res.profile)),
    );
  }

  /** Supprime définitivement le compte, puis déconnecte l'utilisateur. */
  deleteAccount(password: string): Observable<void> {
    return this.http
      .delete<void>(this.apiUrl, { body: { password } })
      .pipe(tap(() => this.auth.logout()));
  }
}

function toProfile(json: UserProfileJson): UserProfile {
  return { ...json, createdAt: new Date(json.createdAt) };
}
