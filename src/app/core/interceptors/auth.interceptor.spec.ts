import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { TokenStorage } from '../auth/token-storage';
import { authResponse } from '../testing/auth-fixtures';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let tokens: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    tokens = TestBed.inject(TokenStorage);
  });

  afterEach(() => http.verify());

  it('agrega el Bearer token a la API', () => {
    tokens.save('access-1', 'refresh-1');
    client.get('/api/v1/users').subscribe();

    expect(http.expectOne('/api/v1/users').request.headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('no envía token a los endpoints públicos de autenticación', () => {
    tokens.save('access-1', 'refresh-1');
    client.post('/api/v1/auth/login', {}).subscribe();

    expect(http.expectOne('/api/v1/auth/login').request.headers.has('Authorization')).toBe(false);
  });

  it('ante un 401 renueva el token una vez y reintenta la petición', () => {
    tokens.save('expirado', 'refresh-1');
    let body: unknown;
    client.get('/api/v1/users').subscribe((response) => (body = response));

    http.expectOne('/api/v1/users').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/v1/auth/refresh').flush(authResponse({ accessToken: 'access-2', refreshToken: 'refresh-2' }));
    const retry = http.expectOne('/api/v1/users');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ ok: true });

    expect(body).toEqual({ ok: true });
  });

  it('si el refresh falla, cierra la sesión y va al login', () => {
    tokens.save('expirado', 'refresh-1');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    client.get('/api/v1/users').subscribe({ error: () => undefined });

    http.expectOne('/api/v1/users').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/v1/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
    expect(tokens.getRefreshToken()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('un 403 no dispara refresh', () => {
    tokens.save('access-1', 'refresh-1');
    client.get('/api/v1/users').subscribe({ error: () => undefined });

    http.expectOne('/api/v1/users').flush(null, { status: 403, statusText: 'Forbidden' });
    http.expectNone('/api/v1/auth/refresh');
  });
});
