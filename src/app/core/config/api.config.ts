import { InjectionToken } from '@angular/core';

/**
 * Base de la API REST. Es relativa: en desarrollo la resuelve el proxy de
 * `ng serve` (proxy.conf.json) y en producción el mismo dominio.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1',
});

/** Endpoints públicos: no llevan token ni disparan refresh ante un 401. */
export const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/reset-password'];
