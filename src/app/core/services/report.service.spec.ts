import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { variationPct } from '../models/report.models';
import { ReportService } from './report.service';

describe('ReportService', () => {
  let service: ReportService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ReportService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('exporta con los filtros del reporte y pide un blob', () => {
    service.export('revenue', { from: '2026-09-01', to: '2026-09-30', groupBy: 'SEMANAL' }).subscribe();
    const request = http.expectOne((r) => r.url === '/api/v1/reports/revenue/export');
    expect(request.request.params.get('groupBy')).toBe('SEMANAL');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['﻿a;b']));
  });

  it('el reporte de morosos se exporta sin rango', () => {
    service.export('delinquent-clients', null).subscribe();
    const request = http.expectOne((r) => r.url === '/api/v1/reports/delinquent-clients/export');
    expect(request.request.params.keys()).toEqual([]);
    request.flush(new Blob(['']));
  });
});

describe('variationPct', () => {
  it('calcula la variación con un decimal y sin base devuelve null', () => {
    expect(variationPct(1200, 1000)).toBe(20);
    expect(variationPct(900, 1200)).toBe(-25);
    expect(variationPct(500, 0)).toBeNull();
  });
});
