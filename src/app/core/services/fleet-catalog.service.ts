import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { Brand, VehicleCategory, VehicleModel } from '../models/fleet.models';

/** Marcas, modelos y categorías (PRD-03 HU-03-01). */
@Injectable({ providedIn: 'root' })
export class FleetCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  brands(): Observable<Brand[]> {
    return this.http.get<Brand[]>(`${this.baseUrl}/vehicle-brands`).pipe(catchError(toApiError));
  }

  createBrand(name: string): Observable<Brand> {
    return this.http.post<Brand>(`${this.baseUrl}/vehicle-brands`, { name }).pipe(catchError(toApiError));
  }

  updateBrand(id: string, name: string): Observable<Brand> {
    return this.http.put<Brand>(`${this.baseUrl}/vehicle-brands/${id}`, { name }).pipe(catchError(toApiError));
  }

  createModel(brandId: string, name: string): Observable<VehicleModel> {
    return this.http.post<VehicleModel>(`${this.baseUrl}/vehicle-models`, { brandId, name }).pipe(catchError(toApiError));
  }

  updateModel(id: string, brandId: string, name: string): Observable<VehicleModel> {
    return this.http
      .put<VehicleModel>(`${this.baseUrl}/vehicle-models/${id}`, { brandId, name })
      .pipe(catchError(toApiError));
  }

  categories(): Observable<VehicleCategory[]> {
    return this.http.get<VehicleCategory[]>(`${this.baseUrl}/vehicle-categories`).pipe(catchError(toApiError));
  }

  saveCategory(category: Omit<VehicleCategory, 'id'>, id?: string): Observable<VehicleCategory> {
    const request$ = id
      ? this.http.put<VehicleCategory>(`${this.baseUrl}/vehicle-categories/${id}`, category)
      : this.http.post<VehicleCategory>(`${this.baseUrl}/vehicle-categories`, category);
    return request$.pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
