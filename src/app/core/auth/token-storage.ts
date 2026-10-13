import { Injectable } from '@angular/core';

const REFRESH_TOKEN_KEY = 'fleetsync.refreshToken';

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
    }
  }

  clear(): void {
    this.accessToken = null;
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
    }
  }
}
