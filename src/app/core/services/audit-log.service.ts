import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { AuditLog, AuditQuery } from '../models/admin.models';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import { toHttpParams } from './http-params';

/** Bitácora de auditoría (PRD-01 HU-01-10). */
@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/audit-logs`;

  search(query: AuditQuery): Observable<PageResponse<AuditLog>> {
    return this.http
      .get<PageResponse<AuditLog>>(this.url, { params: toHttpParams({ ...query, sort: 'createdAt,desc' }) })
      .pipe(catchError((error: unknown) => throwError(() => ApiError.from(error))));
  }
}
