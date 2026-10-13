import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import { InvoiceSummary } from '../models/billing.models';
import {
  ClientDashboard,
  Contract,
  ContractConditions,
  ContractQuery,
  ContractQuote,
  ContractSummary,
  DeliveryRequest,
  ReturnPreview,
  ReturnRequest,
} from '../models/contract.models';
import { toHttpParams } from './http-params';

/** Contratos, solicitudes y actas (PRD-06). */
@Injectable({ providedIn: 'root' })
export class ContractService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly url = `${this.baseUrl}/contracts`;

  list(query: ContractQuery): Observable<PageResponse<ContractSummary>> {
    return this.http
      .get<PageResponse<ContractSummary>>(this.url, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  get(id: string): Observable<Contract> {
    return this.http.get<Contract>(`${this.url}/${id}`).pipe(catchError(toApiError));
  }

  quote(vehicleId: string, startDate: string, endDate: string): Observable<ContractQuote> {
    return this.http.post<ContractQuote>(`${this.url}/quote`, { vehicleId, startDate, endDate }).pipe(catchError(toApiError));
  }

  request(vehicleId: string, startDate: string, endDate: string, notes: string | null): Observable<Contract> {
    return this.http
      .post<Contract>(`${this.url}/requests`, { vehicleId, startDate, endDate, notes })
      .pipe(catchError(toApiError));
  }

  create(body: {
    clientId: string;
    vehicleId: string;
    startDate: string;
    endDate: string;
    conditions: ContractConditions;
    notes: string | null;
  }): Observable<Contract> {
    return this.http.post<Contract>(this.url, body).pipe(catchError(toApiError));
  }

  approve(id: string, conditions: ContractConditions): Observable<Contract> {
    return this.http.post<Contract>(`${this.url}/${id}/approve`, conditions).pipe(catchError(toApiError));
  }

  reject(id: string, reason: string): Observable<Contract> {
    return this.http.post<Contract>(`${this.url}/${id}/reject`, { reason }).pipe(catchError(toApiError));
  }

  deliver(id: string, body: DeliveryRequest): Observable<Contract> {
    return this.http.post<Contract>(`${this.url}/${id}/deliver`, body).pipe(catchError(toApiError));
  }

  previewReturn(id: string, body: ReturnRequest): Observable<ReturnPreview> {
    return this.http.post<ReturnPreview>(`${this.url}/${id}/return/preview`, body).pipe(catchError(toApiError));
  }

  returnVehicle(id: string, body: ReturnRequest): Observable<Contract> {
    return this.http.post<Contract>(`${this.url}/${id}/return`, body).pipe(catchError(toApiError));
  }

  cancel(id: string, reason: string, returnInspection: ReturnRequest | null = null): Observable<Contract> {
    return this.http
      .post<Contract>(`${this.url}/${id}/cancel`, { reason, returnInspection })
      .pipe(catchError(toApiError));
  }

  invoices(id: string): Observable<InvoiceSummary[]> {
    return this.http.get<InvoiceSummary[]>(`${this.url}/${id}/invoices`).pipe(catchError(toApiError));
  }

  /** PDF generado al vuelo; se descarga con el token (no es una URL pública). */
  pdf(id: string): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/pdf`, { responseType: 'blob' }).pipe(catchError(toApiError));
  }

  myDashboard(): Observable<ClientDashboard> {
    return this.http.get<ClientDashboard>(`${this.baseUrl}/me/dashboard`).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}

/** Descarga un blob con un nombre de archivo. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
