import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import {
  Client,
  ClientContractSummary,
  ClientInvoiceSummary,
  ClientProfile,
  ClientProfileUpdateRequest,
  ClientQuery,
  ClientSaveRequest,
  ClientStatus,
  ClientSummary,
} from '../models/client.models';
import { toHttpParams } from './http-params';

/** Clientes (PRD-02): gestión por el personal y "Mi perfil" del cliente. */
@Injectable({ providedIn: 'root' })
export class ClientService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly url = `${this.baseUrl}/clients`;

  list(query: ClientQuery): Observable<PageResponse<ClientSummary>> {
    return this.http
      .get<PageResponse<ClientSummary>>(this.url, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  get(id: string): Observable<Client> {
    return this.http.get<Client>(`${this.url}/${id}`).pipe(catchError(toApiError));
  }

  create(request: ClientSaveRequest): Observable<Client> {
    return this.http.post<Client>(this.url, request).pipe(catchError(toApiError));
  }

  update(id: string, request: ClientSaveRequest): Observable<Client> {
    return this.http.put<Client>(`${this.url}/${id}`, request).pipe(catchError(toApiError));
  }

  changeStatus(id: string, status: ClientStatus, reason: string): Observable<Client> {
    return this.http.patch<Client>(`${this.url}/${id}/status`, { status, reason }).pipe(catchError(toApiError));
  }

  contracts(id: string): Observable<ClientContractSummary[]> {
    return this.http.get<ClientContractSummary[]>(`${this.url}/${id}/contracts`).pipe(catchError(toApiError));
  }

  invoices(id: string): Observable<ClientInvoiceSummary[]> {
    return this.http.get<ClientInvoiceSummary[]>(`${this.url}/${id}/invoices`).pipe(catchError(toApiError));
  }

  myProfile(): Observable<ClientProfile> {
    return this.http.get<ClientProfile>(`${this.baseUrl}/me/client-profile`).pipe(catchError(toApiError));
  }

  updateMyProfile(request: ClientProfileUpdateRequest): Observable<ClientProfile> {
    return this.http.put<ClientProfile>(`${this.baseUrl}/me/client-profile`, request).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
