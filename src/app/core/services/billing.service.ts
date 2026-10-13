import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from '../config/api.config';
import { ApiError } from '../models/api-error';
import { PageResponse } from '../models/api.models';
import {
  Invoice,
  InvoiceQuery,
  InvoiceSummary,
  InvoiceTotals,
  Payment,
  PaymentCreateRequest,
  PaymentQuery,
} from '../models/billing.models';
import { toHttpParams } from './http-params';

/** Facturas, cuentas por cobrar y pagos (PRD-08). */
@Injectable({ providedIn: 'root' })
export class BillingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  invoices(query: InvoiceQuery): Observable<PageResponse<InvoiceSummary>> {
    return this.http
      .get<PageResponse<InvoiceSummary>>(`${this.baseUrl}/invoices`, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  totals(query: InvoiceQuery): Observable<InvoiceTotals> {
    const { page, size, sort, ...filters } = query;
    void page;
    void size;
    void sort;
    return this.http
      .get<InvoiceTotals>(`${this.baseUrl}/invoices/summary`, { params: toHttpParams({ ...filters }) })
      .pipe(catchError(toApiError));
  }

  invoice(id: string): Observable<Invoice> {
    return this.http.get<Invoice>(`${this.baseUrl}/invoices/${id}`).pipe(catchError(toApiError));
  }

  voidInvoice(id: string, reason: string): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.baseUrl}/invoices/${id}/void`, { reason }).pipe(catchError(toApiError));
  }

  payments(query: PaymentQuery): Observable<PageResponse<Payment>> {
    return this.http
      .get<PageResponse<Payment>>(`${this.baseUrl}/payments`, { params: toHttpParams({ ...query }) })
      .pipe(catchError(toApiError));
  }

  registerPayment(request: PaymentCreateRequest): Observable<Payment> {
    return this.http.post<Payment>(`${this.baseUrl}/payments`, request).pipe(catchError(toApiError));
  }

  voidPayment(id: string, reason: string): Observable<Payment> {
    return this.http.post<Payment>(`${this.baseUrl}/payments/${id}/void`, { reason }).pipe(catchError(toApiError));
  }
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
