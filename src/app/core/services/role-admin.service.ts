import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { PermissionGroup, Role } from '../models/admin.models';
import { ApiError } from '../models/api-error';

/** Roles y permisos (PRD-01 HU-01-09). */
@Injectable({ providedIn: 'root' })
export class RoleAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listRoles(): Observable<Role[]> {
    return this.http.get<Role[]>(`${this.baseUrl}/roles`).pipe(catchError(toApiError));
  }

  listPermissions(): Observable<PermissionGroup[]> {
    return this.http.get<PermissionGroup[]>(`${this.baseUrl}/permissions`).pipe(catchError(toApiError));
  }

  updatePermissions(roleId: string, permissionCodes: string[]): Observable<Role> {
    return this.http
      .put<Role>(`${this.baseUrl}/roles/${roleId}/permissions`, { permissionCodes })
      .pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
