import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import {
  Dashboard,
  DelinquentClientsReport,
  OccupancyReport,
  ReportKind,
  ReportRange,
  RevenueReport,
} from '../models/report.models';
import { toHttpParams } from './http-params';

/** Dashboard de KPIs y reportes (PRD-10). */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  dashboard(): Observable<Dashboard> {
    return this.http.get<Dashboard>(`${this.baseUrl}/dashboard`).pipe(catchError(toApiError));
  }

  occupancy(range: ReportRange): Observable<OccupancyReport> {
    return this.http
      .get<OccupancyReport>(`${this.baseUrl}/reports/occupancy`, { params: toHttpParams({ ...range }) })
      .pipe(catchError(toApiError));
  }

  revenue(range: ReportRange): Observable<RevenueReport> {
    return this.http
      .get<RevenueReport>(`${this.baseUrl}/reports/revenue`, { params: toHttpParams({ ...range }) })
      .pipe(catchError(toApiError));
  }

  delinquentClients(): Observable<DelinquentClientsReport> {
    return this.http.get<DelinquentClientsReport>(`${this.baseUrl}/reports/delinquent-clients`).pipe(catchError(toApiError));
  }

  /** CSV con los mismos filtros del reporte (requiere report.export). */
  export(kind: ReportKind, range: ReportRange | null): Observable<Blob> {
    return this.http
      .get(`${this.baseUrl}/reports/${kind}/export`, { params: toHttpParams({ ...(range ?? {}) }), responseType: 'blob' })
      .pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
