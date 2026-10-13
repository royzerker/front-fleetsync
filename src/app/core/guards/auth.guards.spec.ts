import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { authResponse } from '../testing/auth-fixtures';
import { authGuard, clientGuard, permissionGuard, staffGuard } from './auth.guards';

describe('guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/admin/usuarios' } as RouterStateSnapshot;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  function loginAs(user: Parameters<typeof authResponse>[1]): void {
    TestBed.inject(AuthService).login({ email: 'x@x.com', password: 'x' }).subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/login').flush(authResponse({}, user));
  }

  const run = <T>(guard: (...args: never[]) => T) =>
    TestBed.runInInjectionContext(() => (guard as (r: ActivatedRouteSnapshot, s: RouterStateSnapshot) => T)(route, state));

  it('authGuard envía al login conservando la URL', () => {
    const result = run(authGuard) as UrlTree;
    expect(result.toString()).toBe('/login?returnUrl=%2Fadmin%2Fusuarios');
  });

  it('permissionGuard permite con el permiso y redirige sin él', () => {
    loginAs({ permissions: ['user.read'] });
    expect(run(permissionGuard('user.read'))).toBe(true);
    expect((run(permissionGuard('audit.read')) as UrlTree).toString()).toBe('/sin-permiso');
  });

  it('staffGuard y clientGuard separan personal y portal', () => {
    loginAs({ role: 'CLIENTE', permissions: [] });
    expect((run(staffGuard) as UrlTree).toString()).toBe('/portal');
    expect(run(clientGuard)).toBe(true);
  });
});
