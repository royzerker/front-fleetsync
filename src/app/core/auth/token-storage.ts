import { Injectable } from '@angular/core';

const REFRESH_TOKEN_KEY = 'fleetsync.refreshToken';

/**
 * Almacenamiento de tokens (CLAUDE.md §12.3): el access token solo en memoria,
 * el refresh token en localStorage para sobrevivir a recargas. Nunca se
 * escriben tokens en consola ni en logs.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  private accessToken: string | null = null;

  getAccessToken(): string | null {
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  save(accessToken: string, refreshToken: string): void {
    this.accessToken = accessToken;
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    } catch {
      // Navegación privada sin almacenamiento: la sesión dura lo que la pestaña.
    }
  }

  clear(): void {
    this.accessToken = null;
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // nada que limpiar
    }
  }
}
