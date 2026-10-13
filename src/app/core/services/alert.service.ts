import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import { Alert, AlertQuery, AppNotification } from '../models/alert.models';
import { toHttpParams } from './http-params';

/** Bandeja de alertas (PRD-09 HU-09-03) y notificaciones propias (HU-09-02). */
@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly alertsUrl = `${this.baseUrl}/alerts`;
  private readonly notificationsUrl = `${this.baseUrl}/me/notifications`;

  list(query: AlertQuery): Observable<PageResponse<Alert>> {
    return this.http
      .get<PageResponse<Alert>>(this.alertsUrl, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  markRead(id: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.alertsUrl}/${id}/read`, null).pipe(catchError(toApiError));
  }

  resolve(id: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.alertsUrl}/${id}/resolve`, null).pipe(catchError(toApiError));
  }

  dismiss(id: string, reason: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.alertsUrl}/${id}/dismiss`, { reason }).pipe(catchError(toApiError));
  }

  myNotifications(size = 20): Observable<PageResponse<AppNotification>> {
    return this.http
      .get<PageResponse<AppNotification>>(this.notificationsUrl, { params: { size } })
      .pipe(catchError(toApiError));
  }

  unreadCount(): Observable<number> {
    return this.http
      .get<{ count: number }>(`${this.notificationsUrl}/unread-count`)
      .pipe(map((response) => response.count), catchError(toApiError));
  }

  markNotificationRead(id: string): Observable<AppNotification> {
    return this.http.post<AppNotification>(`${this.notificationsUrl}/${id}/read`, null).pipe(catchError(toApiError));
  }

  markAllNotificationsRead(): Observable<void> {
    return this.http.post<unknown>(`${this.notificationsUrl}/read-all`, null).pipe(
      map(() => undefined),
      catchError(toApiError),
    );
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
