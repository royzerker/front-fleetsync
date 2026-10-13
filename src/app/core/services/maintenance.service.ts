import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import {
  Maintenance,
  MaintenanceCompleteRequest,
  MaintenanceQuery,
  MaintenanceSaveRequest,
  VehicleMaintenanceHistory,
} from '../models/maintenance.models';
import { toHttpParams } from './http-params';

/** Mantenimientos de la flota (PRD-05). */
@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly url = `${this.baseUrl}/maintenance-records`;

  list(query: MaintenanceQuery): Observable<PageResponse<Maintenance>> {
    return this.http.get<PageResponse<Maintenance>>(this.url, { params: toHttpParams({ ...query }) }).pipe(catchError(toApiError));
  }

  schedule(request: MaintenanceSaveRequest): Observable<Maintenance> {
    return this.http.post<Maintenance>(this.url, request).pipe(catchError(toApiError));
  }

  update(id: string, request: MaintenanceSaveRequest): Observable<Maintenance> {
    return this.http.put<Maintenance>(`${this.url}/${id}`, request).pipe(catchError(toApiError));
  }

  start(id: string, mileageKm: number | null): Observable<Maintenance> {
    return this.http.post<Maintenance>(`${this.url}/${id}/start`, { mileageKm }).pipe(catchError(toApiError));
  }

  complete(id: string, request: MaintenanceCompleteRequest): Observable<Maintenance> {
    return this.http.post<Maintenance>(`${this.url}/${id}/complete`, request).pipe(catchError(toApiError));
  }

  cancel(id: string, reason: string): Observable<Maintenance> {
    return this.http.post<Maintenance>(`${this.url}/${id}/cancel`, { reason }).pipe(catchError(toApiError));
  }

  vehicleHistory(vehicleId: string): Observable<VehicleMaintenanceHistory> {
    return this.http
      .get<VehicleMaintenanceHistory>(`${this.baseUrl}/vehicles/${vehicleId}/maintenance-records`)
      .pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
