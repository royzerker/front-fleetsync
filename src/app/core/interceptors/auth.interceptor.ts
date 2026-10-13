import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { TokenStorage } from '../auth/token-storage';
import { PUBLIC_AUTH_PATHS } from '../config/api.config';

/**
 * Adjunta `Authorization: Bearer` a las peticiones de la API y, ante un 401,
 * intenta un único refresh y reintenta la petición (CLAUDE.md §12.3). Si el
 * refresh falla, cierra la sesión y lleva al login conservando la URL.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiRequest(request) || isPublicAuthRequest(request)) {
    return next(request);
  }

  const tokens = inject(TokenStorage);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(withToken(request, tokens.getAccessToken())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !tokens.getRefreshToken()) {
        return throwError(() => error);
      }
      return auth.refreshAccessToken().pipe(
        switchMap((accessToken) => next(withToken(request, accessToken))),
        catchError((refreshError: unknown) => {
          auth.clearSession();
          void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};

function withToken(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
}

function isApiRequest(request: HttpRequest<unknown>): boolean {
  return request.url.startsWith('/api/');
}

function isPublicAuthRequest(request: HttpRequest<unknown>): boolean {
  return PUBLIC_AUTH_PATHS.some((path) => request.url.endsWith(path));
}
