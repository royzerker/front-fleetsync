import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiError } from '../models/api-error';
import { defaultPeriod, evaluate, formatMeasure, formatThreshold } from '../models/sla.models';
import { SlaService } from './sla.service';

describe('SlaService', () => {
  let service: SlaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SlaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('search envía solo los filtros con valor', () => {
    service.search({ compliant: false, metricCode: null, from: '2026-09-01', to: '2026-09-30', page: 0, size: 20 }).subscribe();
    const request = http.expectOne((r) => r.url === '/api/v1/sla/compliance-records');
    expect(request.request.params.get('compliant')).toBe('false');
    expect(request.request.params.has('metricCode')).toBe(false);
    expect(request.request.params.get('from')).toBe('2026-09-01');
    request.flush({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('una medición duplicada expone el código de negocio', () => {
    let error: ApiError | undefined;
    service
      .recordManual('s-1', { periodStart: '2026-09-01', periodEnd: '2026-09-30', measuredValue: 30, notes: null })
      .subscribe({ error: (e: ApiError) => (error = e) });
    http.expectOne('/api/v1/contract-slas/s-1/compliance-records').flush(
      { status: 409, code: 'SLA_MEASUREMENT_EXISTS', detail: 'Ya hay una medición para ese periodo.' },
      { status: 409, statusText: 'Conflict' },
    );
    expect(error?.code).toBe('SLA_MEASUREMENT_EXISTS');
  });
});

describe('sla.models', () => {
  it('formatea umbrales y mediciones con su unidad', () => {
    expect(formatThreshold('>=', 95, '%')).toBe('≥ 95 %');
    expect(formatThreshold('<=', 24, 'horas')).toBe('≤ 24 horas');
    expect(formatMeasure(96.6667, '%')).toBe('96.67 %');
  });

  it('evalúa el cumplimiento como el backend (RN-07-02)', () => {
    expect(evaluate('>=', 95, 95)).toBe(true);
    expect(evaluate('>=', 90, 95)).toBe(false);
    expect(evaluate('<=', 30, 24)).toBe(false);
  });

  it('sugiere el último periodo cerrado recortado al contrato', () => {
    expect(defaultPeriod('MENSUAL', '2026-08-01', '2026-10-09')).toEqual({ start: '2026-09-01', end: '2026-09-30' });
    expect(defaultPeriod('MENSUAL', '2026-09-10', '2026-10-09')).toEqual({ start: '2026-09-10', end: '2026-09-30' });
    // 2026-10-09 es viernes: la última semana cerrada es lun 28/09 – dom 04/10.
    expect(defaultPeriod('SEMANAL', '2026-08-01', '2026-10-09')).toEqual({ start: '2026-09-28', end: '2026-10-04' });
    expect(defaultPeriod('DIARIO', '2026-08-01', '2026-10-09')).toEqual({ start: '2026-10-08', end: '2026-10-08' });
    expect(defaultPeriod('CONTRATO', '2026-08-01', '2026-10-09')).toEqual({ start: '2026-08-01', end: '2026-10-09' });
  });
});
