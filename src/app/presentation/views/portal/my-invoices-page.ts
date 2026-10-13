import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';

import { ApiError } from '../../../core/models/api-error';
import { InvoiceSummary } from '../../../core/models/billing.models';
import { BillingService } from '../../../core/services/billing.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** "Mis facturas" del cliente (PRD-08 HU-08-10): saldo, vencimiento y detalle. */
@Component({
  selector: 'fs-my-invoices-page',
  imports: [RouterLink, MatTableModule, MatProgressBarModule, MatButtonToggleModule, PageHeader, StatusBadge, LimaDatePipe, PenCurrencyPipe],
  template: `
    <fs-page-header title="Mis facturas" subtitle="Comprobantes de tus alquileres y su saldo" />

    @if (totals.hasValue()) {
      <section class="kpis" aria-label="Resumen">
        <div class="kpi fs-card">
          <span class="kpi-label">Saldo pendiente</span>
          <span class="kpi-value fs-numeric">{{ totals.value().balance | penCurrency }}</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Vencido</span>
          <span class="kpi-value fs-numeric" [class.danger]="totals.value().overdueBalance > 0">{{ totals.value().overdueBalance | penCurrency }}</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Pagado</span>
          <span class="kpi-value fs-numeric success">{{ totals.value().collected | penCurrency }}</span>
        </div>
      </section>
    }

    <mat-button-toggle-group class="tabs" [value]="onlyBalance()" (change)="onlyBalance.set($event.value)" aria-label="Filtro" hideSingleSelectionIndicator>
      <mat-button-toggle [value]="false">Todas</mat-button-toggle>
      <mat-button-toggle [value]="true">Con saldo</mat-button-toggle>
    </mat-button-toggle-group>

    <div class="fs-table-wrapper fs-table-responsive">
      @if (result.isLoading()) {
        <mat-progress-bar mode="indeterminate" aria-label="Cargando facturas" />
      }
      <table mat-table [dataSource]="rows()">
        <ng-container matColumnDef="invoiceNumber">
          <th mat-header-cell *matHeaderCellDef>Comprobante</th>
          <td mat-cell *matCellDef="let i">
            <a class="number fs-numeric" [routerLink]="['/portal/facturas', i.id]">{{ i.invoiceNumber }}</a>
            <span class="sub fs-numeric">{{ i.contractNumber }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="issueDate">
          <th mat-header-cell *matHeaderCellDef>Emisión</th>
          <td mat-cell *matCellDef="let i" class="fs-numeric nowrap">{{ i.issueDate | limaDate }}</td>
        </ng-container>
        <ng-container matColumnDef="dueDate">
          <th mat-header-cell *matHeaderCellDef>Vencimiento</th>
          <td mat-cell *matCellDef="let i" class="fs-numeric nowrap">{{ i.dueDate | limaDate }}</td>
        </ng-container>
        <ng-container matColumnDef="totalAmount">
          <th mat-header-cell *matHeaderCellDef class="num">Total</th>
          <td mat-cell *matCellDef="let i" class="num fs-numeric">{{ i.totalAmount | penCurrency }}</td>
        </ng-container>
        <ng-container matColumnDef="balanceDue">
          <th mat-header-cell *matHeaderCellDef class="num">Saldo</th>
          <td mat-cell *matCellDef="let i" class="num fs-numeric strong" [class.overdue]="i.daysOverdue > 0">
            {{ i.status === 'ANULADA' ? '—' : (i.balanceDue | penCurrency) }}
          </td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let i"><fs-status-badge [status]="i.status" /></td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns" class="clickable" (click)="open(row)"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (loadError()) { {{ loadError() }} } @else if (!result.isLoading()) { No tienes facturas{{ onlyBalance() ? ' con saldo' : '' }}. }
          </td>
        </tr>
      </table>
    </div>
  `,
  styleUrls: ['../billing/billing-shared.scss'],
  styles: `.tabs { margin-bottom: var(--fs-space-4); } .kpis { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyInvoicesPage {
  private readonly billing = inject(BillingService);
  private readonly router = inject(Router);

  protected readonly columns = ['invoiceNumber', 'issueDate', 'dueDate', 'totalAmount', 'balanceDue', 'status'];
  protected readonly onlyBalance = signal(false);

  protected readonly result = rxResource({
    params: () => ({ withBalance: this.onlyBalance() || null, page: 0, size: 100, sort: 'issueDate,desc' }),
    stream: ({ params }) => this.billing.invoices(params),
  });
  protected readonly totals = rxResource({ stream: () => this.billing.totals({}) });
  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected open(invoice: InvoiceSummary): void {
    void this.router.navigate(['/portal/facturas', invoice.id]);
  }
}
