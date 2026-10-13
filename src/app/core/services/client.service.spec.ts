import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiError } from '../models/api-error';
import { ClientService } from './client.service';

describe('ClientService', () => {
  let service: ClientService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ClientService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list envía solo los filtros con valor', () => {
    service.list({ q: 'jorge', status: null, paymentStatus: 'MOROSO', page: 0, size: 20, sort: 'overdueAmount,desc' }).subscribe();

    const request = http.expectOne((r) => r.url === '/api/v1/clients');
    expect(request.request.params.get('q')).toBe('jorge');
    expect(request.request.params.get('paymentStatus')).toBe('MOROSO');
    expect(request.request.params.get('sort')).toBe('overdueAmount,desc');
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
  });

  it('changeStatus usa PATCH con estado y motivo', () => {
    service.changeStatus('c-1', 'BLOQUEADO', 'Deuda').subscribe();

    const request = http.expectOne('/api/v1/clients/c-1/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'BLOQUEADO', reason: 'Deuda' });
    request.flush({});
  });

  it('los errores se convierten en ApiError con el código de negocio', () => {
    let error: ApiError | undefined;
    service.changeStatus('c-1', 'INACTIVO', 'Baja').subscribe({ error: (e: ApiError) => (error = e) });
    http
      .expectOne('/api/v1/clients/c-1/status')
      .flush(
        { status: 422, code: 'CLIENT_HAS_OPEN_CONTRACTS', detail: 'No se puede inactivar.' },
        { status: 422, statusText: 'Unprocessable Content' },
      );

    expect(error?.code).toBe('CLIENT_HAS_OPEN_CONTRACTS');
    expect(error?.detail).toBe('No se puede inactivar.');
  });

  it('el perfil del cliente usa /me/client-profile', () => {
    service.updateMyProfile({ phone: null, address: null, driverLicenseNumber: 'Q1', driverLicenseExpiry: '2027-01-01' }).subscribe();

    const request = http.expectOne('/api/v1/me/client-profile');
    expect(request.request.method).toBe('PUT');
    request.flush({});
  });
});
