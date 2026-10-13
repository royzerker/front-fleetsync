import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { AgingBuckets } from '../../../core/models/report.models';
import { ReportService } from '../../../core/services/report.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { ReportToolbar } from './report-toolbar';

const BUCKETS: { key: keyof AgingBuckets; label: string; token: string }[] = [
  { key: 'days1To30', label: '1–30 días', token: 'var(--fs-warning)' },
  { key: 'days31To60', label: '31–60 días', token: 'var(--fs-orange)' },
  { key: 'days61To90', label: '61–90 días', token: 'var(--fs-danger)' },
  { key: 'over90', label: 'Más de 90 días', token: 'var(--fs-danger-strong)' },
];

/** Reporte de clientes morosos con antigüedad del saldo vencido (PRD-10 HU-10-06). */
@Component({
  selector: 'fs-delinquent-report-page',
  imports: [MatProgressBarModule, MatTableModule, RouterLink, PageHeader, ReportToolbar, LimaDatePipe, PenCurrencyPipe],
  template: `
    <fs-page-header title="Reportes" subtitle="Ocupación, ingresos y morosidad de la operación" />
    <fs-report-toolbar kind="delinquent-clients" />

    @if (report.isLoading() && !report.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando reporte" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }
    @if (report.hasValue()) {
      @let r = report.value();
      <section class="kpis" aria-label="Saldo vencido por antigüedad">
        <div class="kpi fs-card">
          <span class="kpi-label">Saldo vencido</span>
          <span class="kpi-value fs-numeric" [class.danger]="r.totalOverdue > 0">{{ r.totalOverdue | penCurrency }}</span>
          <span class="kpi-note fs-numeric">{{ r.clients.length }} {{ r.clients.length === 1 ? 'cliente moroso' : 'clientes morosos' }} al {{ r.asOf | limaDate }}</span>
        </div>
        @for (b of buckets; track b.key) {
          <div class="kpi fs-card">
            <span class="kpi-label"><i class="swatch" [style.background]="b.token"></i>{{ b.label }}</span>
            <span class="kpi-value fs-numeric">{{ r.totals[b.key] | penCurrency }}</span>
            <span class="aging-track" aria-hidden="true"><span [style.width.%]="share(r.totals[b.key], r.totalOverdue)" [style.background]="b.token"></span></span>
          </div>
        }
      </section>

      <div class="fs-table-wrapper fs-table-responsive">
        <table mat-table [dataSource]="r.clients">
          <ng-container matColumnDef="client">
            <th mat-header-cell *matHeaderCellDef>Cliente</th>
            <td mat-cell *matCellDef="let c">
              @if (canOpenClient()) {
                <a class="strong number" [routerLink]="['/clientes', c.clientId]">{{ c.clientName }}</a>
              } @else {
                <span class="strong">{{ c.clientName }}</span>
              }
              <span class="sub fs-numeric">{{ c.document }}{{ c.phone ? ' · ' + c.phone : '' }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="invoices">
            <th mat-header-cell *matHeaderCellDef class="num">Facturas</th>
            <td mat-cell *matCellDef="let c" class="num fs-numeric">{{ c.overdueInvoices }}</td>
          </ng-container>
          <ng-container matColumnDef="days">
            <th mat-header-cell *matHeaderCellDef class="num">Días máx.</th>
            <td mat-cell *matCellDef="let c" class="num fs-numeric" [class.overdue]="c.maxDaysOverdue > 60">{{ c.maxDaysOverdue }}</td>
          </ng-container>
          <ng-container matColumnDef="aging">
            <th mat-header-cell *matHeaderCellDef>Antigüedad</th>
            <td mat-cell *matCellDef="let c">
              <span class="aging" role="img" [attr.aria-label]="agingText(c.aging)">
                @for (b of buckets; track b.key) {
                  @if (c.aging[b.key] > 0) {
                    <span [style.width.%]="share(c.aging[b.key], c.overdueBalance)" [style.background]="b.token"></span>
                  }
                }
              </span>
            </td>
          </ng-container>
          <ng-container matColumnDef="balance">
            <th mat-header-cell *matHeaderCellDef class="num">Saldo vencido</th>
            <td mat-cell *matCellDef="let c" class="num fs-numeric strong overdue">{{ c.overdueBalance | penCurrency }}</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns; sticky: true"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *matNoDataRow>
            <td class="empty" [attr.colspan]="columns.length">No hay clientes morosos: todas las facturas vencidas están pagadas.</td>
          </tr>
        </table>
      </div>
    }
  `,
  styleUrl: './report-shared.scss',
  styles: `
    .swatch { display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 2px; vertical-align: -1px; }
    .aging, .aging-track { display: flex; height: 8px; min-width: 120px; overflow: hidden; border-radius: 999px;
      background: var(--fs-surface-muted); }
    .aging > span + span { border-left: 2px solid var(--fs-surface); }
    .aging-track > span { border-radius: inherit; }
    @media (max-width: 599.98px) {
      .mat-column-invoices, .mat-column-aging { display: none; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DelinquentReportPage {
  private readonly reports = inject(ReportService);
  private readonly auth = inject(AuthService);

  protected readonly buckets = BUCKETS;
  protected readonly columns = ['client', 'invoices', 'days', 'aging', 'balance'];
  protected readonly canOpenClient = computed(() => this.auth.hasPermission('client.read'));
  protected readonly report = rxResource({ stream: () => this.reports.delinquentClients() });
  protected readonly loadError = computed(() => {
    const error = this.report.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected share(amount: number, total: number): number {
    return total ? (amount / total) * 100 : 0;
  }

  protected agingText(aging: AgingBuckets): string {
    return BUCKETS.filter((b) => aging[b.key] > 0).map((b) => `${b.label}: S/ ${aging[b.key].toFixed(2)}`).join(', ');
  }
}
