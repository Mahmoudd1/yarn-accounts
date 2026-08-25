import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import { AuthenticatedUser, LoginRequest } from './auth.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/auth`;

  private readonly user = signal<AuthenticatedUser | null>(null);
  /** True once the initial session check has finished, either way. */
  private readonly resolved = signal(false);

  readonly currentUser = this.user.asReadonly();
  readonly sessionResolved = this.resolved.asReadonly();
  readonly isSignedIn = computed(() => this.user() !== null);

  /**
   * Asks the server who we are. The session lives in an HttpOnly cookie that
   * JavaScript cannot read, so this call is the only way to know.
   */
  restoreSession(): Observable<AuthenticatedUser | null> {
    return this.http.get<AuthenticatedUser>(`${this.baseUrl}/me`).pipe(
      catchError(() => of(null)),
      tap((user) => {
        this.user.set(user);
        this.resolved.set(true);
      }),
    );
  }

  login(credentials: LoginRequest): Observable<AuthenticatedUser> {
    return this.http
      .post<AuthenticatedUser>(`${this.baseUrl}/login`, credentials)
      .pipe(tap((user) => {
        this.user.set(user);
        this.resolved.set(true);
      }));
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/logout`, {}).pipe(tap(() => this.user.set(null)));
  }

  /** Called by the interceptor when the server reports the session is gone. */
  clear(): void {
    this.user.set(null);
    this.resolved.set(true);
  }
}
