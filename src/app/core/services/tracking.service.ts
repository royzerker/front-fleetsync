import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { VehiclePosition, VehicleRoute } from '../models/tracking.models';

/** Consultas del monitoreo GPS (PRD-04 HU-04-03 y HU-04-04). */
@Injectable({ providedIn: 'root' })
export class TrackingService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/tracking`;

  /** Snapshot de la flota activa (Redis o BD). */
  positions(): Observable<VehiclePosition[]> {
    return this.http.get<VehiclePosition[]>(`${this.url}/positions`).pipe(catchError(toApiError));
  }

  /** Recorrido de como máximo 7 días. */
  route(vehicleId: string, from: Date, to: Date): Observable<VehicleRoute> {
    return this.http
      .get<VehicleRoute>(`${this.url}/vehicles/${vehicleId}/route`, {
        params: { from: from.toISOString(), to: to.toISOString() },
      })
      .pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
