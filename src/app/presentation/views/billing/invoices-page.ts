import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { INVOICE_STATUS_LABELS, InvoiceQuery, InvoiceSummary } from '../../../core/models/billing.models';
import { InvoiceStatus } from '../../../core/models/client.models';
import { BillingService } from '../../../core/services/billing.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

type Scope = 'all' | 'balance' | 'overdue';

/** Facturas y cuentas por cobrar con totales del filtro (PRD-08 HU-08-08). */
@Component({
  selector: 'fs-invoices-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './invoices-page.html',
  styleUrl: './invoices-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicesPage {
  private readonly billing = inject(BillingService);
  private readonly router = inject(Router);

  protected readonly statusLabels: Record<string, string> = INVOICE_STATUS_LABELS;
  protected readonly statuses = Object.keys(INVOICE_STATUS_LABELS) as InvoiceStatus[];
  protected readonly columns = ['invoiceNumber', 'client', 'issueDate', 'dueDate', 'totalAmount', 'paidAmount', 'balanceDue', 'status'];

  protected readonly search = signal('');
  protected readonly status = signal<InvoiceStatus | ''>('');
  protected readonly scope = signal<Scope>('all');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);

  private readonly term = toSignal(toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()), { initialValue: '' });

  private readonly filters = computed<InvoiceQuery>(() => ({
    q: this.term().trim() || null,
    status: this.status() || null,
    withBalance: this.scope() === 'balance' || null,
    overdueOnly: this.scope() === 'overdue' || null,
  }));

  protected readonly result = rxResource({
    params: () => ({ ...this.filters(), page: this.pageIndex(), size: this.pageSize(), sort: 'issueDate,desc' }),
    stream: ({ params }) => this.billing.invoices(params),
  });

  protected readonly totals = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.billing.totals(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected reset(): void {
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected open(invoice: InvoiceSummary): void {
    void this.router.navigate(['/facturacion/facturas', invoice.id]);
  }
}
