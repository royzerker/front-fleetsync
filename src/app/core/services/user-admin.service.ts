import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import {
  PasswordResetLink,
  UserCreateRequest,
  UserQuery,
  UserSummary,
  UserUpdateRequest,
} from '../models/admin.models';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import { toHttpParams } from './http-params';

/** Usuarios internos (PRD-01 HU-01-07 y HU-01-08). */
@Injectable({ providedIn: 'root' })
export class UserAdminService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/users`;

  list(query: UserQuery): Observable<PageResponse<UserSummary>> {
    return this.http
      .get<PageResponse<UserSummary>>(this.url, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  create(request: UserCreateRequest): Observable<UserSummary> {
    return this.http.post<UserSummary>(this.url, request).pipe(catchError(toApiError));
  }

  update(id: string, request: UserUpdateRequest): Observable<UserSummary> {
    return this.http.put<UserSummary>(`${this.url}/${id}`, request).pipe(catchError(toApiError));
  }

  setActive(id: string, active: boolean): Observable<UserSummary> {
    return this.http.patch<UserSummary>(`${this.url}/${id}/active`, { active }).pipe(catchError(toApiError));
  }

  createPasswordResetLink(id: string): Observable<PasswordResetLink> {
    return this.http.post<PasswordResetLink>(`${this.url}/${id}/password-reset`, {}).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
