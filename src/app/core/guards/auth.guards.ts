import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isAuthenticated()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).parseUrl(auth.homeRoute()) : true;
};

export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isClient() ? true : inject(Router).parseUrl('/portal');
};

export const clientGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isClient() ? true : inject(Router).parseUrl('/dashboard');
};

export function permissionGuard(...permissions: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.hasAnyPermission(permissions) ? true : inject(Router).parseUrl('/sin-permiso');
  };
}
