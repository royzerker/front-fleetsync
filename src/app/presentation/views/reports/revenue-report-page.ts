import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';

import { ApiError } from '../../../core/models/api-error';
import { PAYMENT_METHOD_LABELS } from '../../../core/models/billing.models';
import { ReportRange } from '../../../core/models/report.models';
import { ReportService } from '../../../core/services/report.service';
import { ChartSeries, FsChart } from '../../../shared/charts/fs-chart';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { periodLabel } from './report-labels';
import { ReportToolbar, presetRange } from './report-toolbar';

const PEN_SHORT = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 0 });

/** Reporte de ingresos (PRD-10 HU-10-05): cobrado vs. facturado, por método de pago y por categoría. */
@Component({
  selector: 'fs-revenue-report-page',
  imports: [DecimalPipe, MatProgressBarModule, MatTableModule, PageHeader, ReportToolbar, FsChart, LimaDatePipe,
    PenCurrencyPipe],
  template: `
    <fs-page-header title="Reportes" subtitle="Ocupación, ingresos y morosidad de la operación" />
    <fs-report-toolbar kind="revenue" [(range)]="range" />

    @if (report.isLoading() && !report.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando reporte" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }
    @if (report.hasValue()) {
      @let r = report.value();
      <section class="kpis" aria-label="Resumen de ingresos">
        <div class="kpi fs-card">
          <span class="kpi-label">Cobrado</span>
          <span class="kpi-value fs-numeric success">{{ r.totalCollected | penCurrency }}</span>
          <span class="kpi-note">Pagos registrados en el rango</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Facturado</span>
          <span class="kpi-value fs-numeric">{{ r.totalBilled | penCurrency }}</span>
          <span class="kpi-note">Comprobantes emitidos, sin anulados</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Cobrado / facturado</span>
          <span class="kpi-value fs-numeric">{{ r.totalBilled ? (r.totalCollected / r.totalBilled * 100 | number: '1.0-1') + ' %' : '—' }}</span>
          <span class="kpi-note">Incluye cobros de facturas de periodos anteriores</span>
        </div>
      </section>

      <div class="grid">
        <section class="panel fs-card" aria-labelledby="revenue-title">
          <h2 id="revenue-title">Cobrado vs. facturado</h2>
          <fs-chart [type]="r.series.length > 45 ? 'line' : 'bar'" [labels]="labels()" [series]="series()" [format]="pen"
            [summary]="'Cobrado ' + (r.totalCollected | penCurrency) + ' y facturado ' + (r.totalBilled | penCurrency) + ' en el rango.'" />
          <details class="data">
            <summary>Ver datos</summary>
            <div class="fs-table-wrapper flat">
              <table mat-table [dataSource]="r.series">
                <ng-container matColumnDef="period">
                  <th mat-header-cell *matHeaderCellDef>Periodo</th>
                  <td mat-cell *matCellDef="let p" class="fs-numeric">
                    {{ p.periodStart | limaDate }}{{ p.periodEnd !== p.periodStart ? ' – ' + (p.periodEnd | limaDate) : '' }}
                  </td>
                </ng-container>
                <ng-container matColumnDef="collected">
                  <th mat-header-cell *matHeaderCellDef class="num">Cobrado</th>
                  <td mat-cell *matCellDef="let p" class="num fs-numeric">{{ p.collected | penCurrency }}</td>
                </ng-container>
                <ng-container matColumnDef="billed">
                  <th mat-header-cell *matHeaderCellDef class="num">Facturado</th>
                  <td mat-cell *matCellDef="let p" class="num fs-numeric">{{ p.billed | penCurrency }}</td>
                </ng-container>
                <tr mat-header-row *matHeaderRowDef="columns; sticky: true"></tr>
                <tr mat-row *matRowDef="let row; columns: columns"></tr>
              </table>
            </div>
          </details>
        </section>

        <div class="stack">
          <section class="panel fs-card" aria-labelledby="method-title">
            <h2 id="method-title">Por método de pago</h2>
            <ul class="bars">
              @for (m of r.byMethod; track m.method) {
                <li>
                  <span>{{ methodLabels[m.method] }}</span>
                  <span class="fs-numeric">{{ m.amount | penCurrency }}</span>
                  <span class="track" aria-hidden="true"><span [style.width.%]="share(m.amount, r.totalCollected)"></span></span>
                </li>
              } @empty {
                <li class="muted">Sin cobros en el rango.</li>
              }
            </ul>
          </section>
          <section class="panel fs-card" aria-labelledby="category-title">
            <h2 id="category-title">Por categoría de vehículo</h2>
            <ul class="bars">
              @for (c of r.byCategory; track c.category) {
                <li>
                  <span>{{ c.category }}</span>
                  <span class="fs-numeric">{{ c.amount | penCurrency }}</span>
                  <span class="track" aria-hidden="true"><span [style.width.%]="share(c.amount, r.totalCollected)"></span></span>
                </li>
              } @empty {
                <li class="muted">Sin cobros en el rango.</li>
              }
            </ul>
          </section>
        </div>
      </div>
    }
  `,
  styleUrl: './report-shared.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevenueReportPage {
  private readonly reports = inject(ReportService);

  protected readonly range = signal<ReportRange | null>(presetRange('last30'));
  protected readonly methodLabels = PAYMENT_METHOD_LABELS;
  protected readonly columns = ['period', 'collected', 'billed'];
  protected readonly pen = (value: number) => PEN_SHORT.format(value);

  protected readonly report = rxResource({
    params: () => this.range()!,
    stream: ({ params }) => this.reports.revenue(params),
  });
  protected readonly loadError = computed(() => {
    const error = this.report.error();
    return error ? ApiError.from(error).detail : '';
  });
  protected readonly labels = computed(() => {
    const r = this.report.hasValue() ? this.report.value() : null;
    return r ? r.series.map((p) => periodLabel(p.periodStart, r.groupBy)) : [];
  });
  protected readonly series = computed<ChartSeries[]>(() => {
    const points = this.report.hasValue() ? this.report.value().series : [];
    return [
      { label: 'Cobrado', data: points.map((p) => p.collected), color: '--fs-primary' },
      { label: 'Facturado', data: points.map((p) => p.billed), color: '--fs-neutral', dashed: true },
    ];
  });

  protected share(amount: number, total: number): number {
    return total ? (amount / total) * 100 : 0;
  }
}
