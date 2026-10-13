import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { authResponse, currentUser } from '../testing/auth-fixtures';
import { AuthService } from './auth.service';
import { TokenStorage } from './token-storage';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let tokens: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(TokenStorage);
  });

  afterEach(() => http.verify());

  it('login guarda la sesión y expone usuario y permisos', () => {
    service.login({ email: 'operador@fleetsync.com', password: 'x' }).subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResponse());

    expect(service.isAuthenticated()).toBe(true);
    expect(service.hasPermission('vehicle.read')).toBe(true);
    expect(service.hasPermission('user.create')).toBe(false);
    expect(service.homeRoute()).toBe('/dashboard');
    expect(tokens.getAccessToken()).toBe('access-1');
    expect(localStorage.getItem('fleetsync.refreshToken')).toBe('refresh-1');
  });

  it('el rol CLIENTE va al portal', () => {
    service.login({ email: 'carlos@mail.com', password: 'x' }).subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResponse({}, { role: 'CLIENTE', permissions: ['rental.browse'] }));

    expect(service.isClient()).toBe(true);
    expect(service.homeRoute()).toBe('/portal');
  });

  it('login fallido devuelve un ApiError con el mensaje del backend', () => {
    let message = '';
    service.login({ email: 'a@b.com', password: 'x' }).subscribe({ error: (e) => (message = e.detail) });
    http
      .expectOne('/api/v1/auth/login')
      .flush({ status: 401, code: 'INVALID_CREDENTIALS', detail: 'Credenciales inválidas.' }, { status: 401, statusText: 'Unauthorized' });

    expect(message).toBe('Credenciales inválidas.');
    expect(service.isAuthenticated()).toBe(false);
  });

  it('peticiones simultáneas comparten un único refresh', () => {
    tokens.save('viejo', 'refresh-1');
    const results: string[] = [];
    service.refreshAccessToken().subscribe((token) => results.push(token));
    service.refreshAccessToken().subscribe((token) => results.push(token));

    const requests = http.match('/api/v1/auth/refresh');
    expect(requests.length).toBe(1);
    requests[0].flush(authResponse({ accessToken: 'access-2', refreshToken: 'refresh-2' }));

    expect(results).toEqual(['access-2', 'access-2']);
    expect(localStorage.getItem('fleetsync.refreshToken')).toBe('refresh-2');
  });

  it('un refresh fallido limpia la sesión', () => {
    tokens.save('viejo', 'refresh-1');
    service.refreshAccessToken().subscribe({ error: () => undefined });
    http.expectOne('/api/v1/auth/refresh').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });

    expect(service.isAuthenticated()).toBe(false);
    expect(tokens.getRefreshToken()).toBeNull();
  });

  it('restoreSession no llama al backend si no hay refresh token', async () => {
    await service.restoreSession();
    http.expectNone('/api/v1/auth/refresh');
    expect(service.isAuthenticated()).toBe(false);
  });

  it('reloadCurrentUser actualiza profileComplete sin renovar tokens', () => {
    service.login({ email: 'carlos@mail.com', password: 'x' }).subscribe();
    http
      .expectOne('/api/v1/auth/login')
      .flush(authResponse({}, { role: 'CLIENTE', permissions: ['rental.browse'], profileComplete: false }));

    service.reloadCurrentUser().subscribe();
    http.expectOne('/api/v1/auth/me').flush(currentUser({ role: 'CLIENTE', profileComplete: true }));

    expect(service.user()?.profileComplete).toBe(true);
    expect(tokens.getAccessToken()).toBe('access-1');
  });
});
