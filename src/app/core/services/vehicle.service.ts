import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import {
  Vehicle,
  VehicleCreateRequest,
  VehicleImage,
  VehicleQuery,
  VehicleStatus,
  VehicleStatusHistory,
  VehicleSummary,
  VehicleUpdateRequest,
} from '../models/fleet.models';
import { toHttpParams } from './http-params';

/** Gestión interna de vehículos (PRD-03 HU-03-02 a HU-03-08). */
@Injectable({ providedIn: 'root' })
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/vehicles`;

  list(query: VehicleQuery): Observable<PageResponse<VehicleSummary>> {
    return this.http
      .get<PageResponse<VehicleSummary>>(this.url, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  get(id: string): Observable<Vehicle> {
    return this.http.get<Vehicle>(`${this.url}/${id}`).pipe(catchError(toApiError));
  }

  create(request: VehicleCreateRequest): Observable<Vehicle> {
    return this.http.post<Vehicle>(this.url, request).pipe(catchError(toApiError));
  }

  update(id: string, request: VehicleUpdateRequest): Observable<Vehicle> {
    return this.http.put<Vehicle>(`${this.url}/${id}`, request).pipe(catchError(toApiError));
  }

  setActive(id: string, active: boolean): Observable<Vehicle> {
    return this.http.patch<Vehicle>(`${this.url}/${id}/active`, { active }).pipe(catchError(toApiError));
  }

  changeStatus(id: string, status: VehicleStatus, reason: string): Observable<Vehicle> {
    return this.http.post<Vehicle>(`${this.url}/${id}/status`, { status, reason }).pipe(catchError(toApiError));
  }

  statusHistory(id: string): Observable<PageResponse<VehicleStatusHistory>> {
    return this.http
      .get<PageResponse<VehicleStatusHistory>>(`${this.url}/${id}/status-history`, { params: { size: 50 } })
      .pipe(catchError(toApiError));
  }

  uploadImage(id: string, file: File): Observable<VehicleImage[]> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<VehicleImage[]>(`${this.url}/${id}/images`, body).pipe(catchError(toApiError));
  }

  setPrimaryImage(id: string, imageId: string): Observable<VehicleImage[]> {
    return this.http
      .patch<VehicleImage[]>(`${this.url}/${id}/images/${imageId}`, { primary: true })
      .pipe(catchError(toApiError));
  }

  deleteImage(id: string, imageId: string): Observable<VehicleImage[]> {
    return this.http.delete<VehicleImage[]>(`${this.url}/${id}/images/${imageId}`).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
