import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiError } from '../models/api-error';
import { BillingService } from './billing.service';

describe('BillingService', () => {
  let service: BillingService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BillingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('totals envía los filtros pero no la paginación', () => {
    service.totals({ q: 'B001', overdueOnly: true, page: 2, size: 20, sort: 'issueDate,desc' }).subscribe();
    const request = http.expectOne((r) => r.url === '/api/v1/invoices/summary');
    expect(request.request.params.get('q')).toBe('B001');
    expect(request.request.params.get('overdueOnly')).toBe('true');
    expect(request.request.params.has('page')).toBe(false);
    request.flush({ count: 0, billed: 0, collected: 0, balance: 0, overdueBalance: 0 });
  });

  it('registrar un pago que excede el saldo expone el código de negocio', () => {
    let error: ApiError | undefined;
    service
      .registerPayment({ invoiceId: 'i-1', amount: 500, paymentDate: '2026-10-08', paymentMethod: 'EFECTIVO', operationReference: null, notes: null })
      .subscribe({ error: (e: ApiError) => (error = e) });
    http.expectOne('/api/v1/payments').flush(
      { status: 422, code: 'PAYMENT_EXCEEDS_BALANCE', detail: 'El monto supera el saldo de la factura (S/ 450.00).' },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    expect(error?.code).toBe('PAYMENT_EXCEEDS_BALANCE');
  });
});
