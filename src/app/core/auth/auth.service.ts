import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, map, of, shareReplay, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import {
  AuthResponse,
  ChangePasswordRequest,
  CurrentUser,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from './auth.models';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokens = inject(TokenStorage);
  private readonly baseUrl = inject(API_BASE_URL);

  private readonly currentUser = signal<CurrentUser | null>(null);
  private refreshInFlight: Observable<string> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isClient = computed(() => this.currentUser()?.role === 'CLIENTE');
  private readonly permissionSet = computed(() => new Set(this.currentUser()?.permissions ?? []));

  hasPermission(permission: string): boolean {
    return this.permissionSet().has(permission);
  }

  hasAnyPermission(permissions: readonly string[]): boolean {
    return permissions.some((permission) => this.permissionSet().has(permission));
  }

  homeRoute(): string {
    return this.isClient() ? '/portal' : '/dashboard';
  }

  login(request: LoginRequest): Observable<CurrentUser> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, request).pipe(
      map((response) => this.startSession(response)),
      catchError((error) => throwError(() => ApiError.from(error))),
    );
  }

  register(request: RegisterRequest): Observable<CurrentUser> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/register`, request).pipe(
      map((response) => this.startSession(response)),
      catchError((error) => throwError(() => ApiError.from(error))),
    );
  }

  changePassword(request: ChangePasswordRequest): Observable<CurrentUser> {
    return this.http.put<AuthResponse>(`${this.baseUrl}/auth/me/password`, request).pipe(
      map((response) => this.startSession(response)),
      catchError((error) => throwError(() => ApiError.from(error))),
    );
  }

  resetPassword(request: ResetPasswordRequest): Observable<void> {
    return this.http
      .post<void>(`${this.baseUrl}/auth/reset-password`, request)
      .pipe(catchError((error) => throwError(() => ApiError.from(error))));
  }

  refreshAccessToken(): Observable<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    const refreshToken = this.tokens.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new ApiError(401, 'NO_SESSION', 'Inicia sesión para continuar.'));
    }
    this.refreshInFlight = this.http
      .post<AuthResponse>(`${this.baseUrl}/auth/refresh`, { refreshToken })
      .pipe(
        map((response) => {
          this.startSession(response);
          return response.accessToken;
        }),
        catchError((error) => {
          this.clearSession();
          return throwError(() => ApiError.from(error));
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay(1),
      );
    return this.refreshInFlight;
  }

  restoreSession(): Promise<void> {
    if (!this.tokens.getRefreshToken()) {
      return Promise.resolve();
    }
    return firstValueFrom(this.refreshAccessToken().pipe(map(() => undefined), catchError(() => of(undefined))));
  }

  logout(): void {
    const refreshToken = this.tokens.getRefreshToken();
    const finish = () => {
      this.clearSession();
      void this.router.navigateByUrl('/login');
    };
    if (!refreshToken || !this.tokens.getAccessToken()) {
      finish();
      return;
    }
    this.http
      .post<void>(`${this.baseUrl}/auth/logout`, { refreshToken })
      .pipe(catchError(() => of(undefined)))
      .subscribe(finish);
  }

  reloadCurrentUser(): Observable<CurrentUser> {
    return this.http.get<CurrentUser>(`${this.baseUrl}/auth/me`).pipe(
      map((user) => {
        this.currentUser.set(user);
        return user;
      }),
      catchError((error) => throwError(() => ApiError.from(error))),
    );
  }

  clearSession(): void {
    this.tokens.clear();
    this.currentUser.set(null);
  }

  private startSession(response: AuthResponse): CurrentUser {
    this.tokens.save(response.accessToken, response.refreshToken);
    this.currentUser.set(response.user);
    return response.user;
  }
}
