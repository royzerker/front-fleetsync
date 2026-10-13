import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import { RentalCatalogDetail, RentalCatalogItem, RentalCatalogQuery } from '../models/fleet.models';
import { toHttpParams } from './http-params';

/** Catálogo de alquiler del portal (PRD-03 HU-03-09). */
@Injectable({ providedIn: 'root' })
export class RentalCatalogService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/rental-catalog/vehicles`;

  list(query: RentalCatalogQuery): Observable<PageResponse<RentalCatalogItem>> {
    return this.http
      .get<PageResponse<RentalCatalogItem>>(this.url, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  get(id: string): Observable<RentalCatalogDetail> {
    return this.http.get<RentalCatalogDetail>(`${this.url}/${id}`).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
