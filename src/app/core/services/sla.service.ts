import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import {
  ComplianceFilter,
  ComplianceQuery,
  ComplianceRecord,
  ComplianceRecordCreateRequest,
  ComplianceSummary,
  ContractSla,
  ContractSlaCreateRequest,
  ContractSlaUpdateRequest,
  SlaMetric,
} from '../models/sla.models';
import { toHttpParams } from './http-params';

/** Acuerdos de nivel de servicio (PRD-07). */
@Injectable({ providedIn: 'root' })
export class SlaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  metrics(): Observable<SlaMetric[]> {
    return this.http.get<SlaMetric[]>(`${this.baseUrl}/sla-metrics`).pipe(catchError(toApiError));
  }

  forContract(contractId: string): Observable<ContractSla[]> {
    return this.http.get<ContractSla[]>(`${this.baseUrl}/contracts/${contractId}/slas`).pipe(catchError(toApiError));
  }

  create(contractId: string, request: ContractSlaCreateRequest): Observable<ContractSla> {
    return this.http.post<ContractSla>(`${this.baseUrl}/contracts/${contractId}/slas`, request).pipe(catchError(toApiError));
  }

  update(slaId: string, request: ContractSlaUpdateRequest): Observable<ContractSla> {
    return this.http.put<ContractSla>(`${this.baseUrl}/contract-slas/${slaId}`, request).pipe(catchError(toApiError));
  }

  setActive(slaId: string, active: boolean): Observable<ContractSla> {
    return this.http.patch<ContractSla>(`${this.baseUrl}/contract-slas/${slaId}/active`, { active }).pipe(catchError(toApiError));
  }

  records(slaId: string): Observable<ComplianceRecord[]> {
    return this.http
      .get<ComplianceRecord[]>(`${this.baseUrl}/contract-slas/${slaId}/compliance-records`)
      .pipe(catchError(toApiError));
  }

  recordManual(slaId: string, request: ComplianceRecordCreateRequest): Observable<ComplianceRecord> {
    return this.http
      .post<ComplianceRecord>(`${this.baseUrl}/contract-slas/${slaId}/compliance-records`, request)
      .pipe(catchError(toApiError));
  }

  deleteRecord(recordId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/sla/compliance-records/${recordId}`).pipe(catchError(toApiError));
  }

  search(query: ComplianceQuery): Observable<PageResponse<ComplianceRecord>> {
    return this.http
      .get<PageResponse<ComplianceRecord>>(`${this.baseUrl}/sla/compliance-records`, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  summary(filter: ComplianceFilter): Observable<ComplianceSummary> {
    return this.http
      .get<ComplianceSummary>(`${this.baseUrl}/sla/compliance-summary`, { params: toHttpParams({ ...filter }) })
      .pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
