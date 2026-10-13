import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';

/** Requiere sesión; si no hay, envía al login conservando la URL solicitada. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isAuthenticated()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Solo para visitantes (login, registro): con sesión activa redirige a su inicio. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).parseUrl(auth.homeRoute()) : true;
};

/** Personal interno (ADMINISTRADOR, OPERADOR, FINANZAS). */
export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isClient() ? true : inject(Router).parseUrl('/portal');
};

/** Portal de autoservicio (rol CLIENTE). */
export const clientGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isClient() ? true : inject(Router).parseUrl('/dashboard');
};

/**
 * Exige al menos uno de los permisos indicados. Ocultar la ruta en el menú no
 * basta: el backend vuelve a validar cada petición.
 */
export function permissionGuard(...permissions: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.hasAnyPermission(permissions) ? true : inject(Router).parseUrl('/sin-permiso');
  };
}
