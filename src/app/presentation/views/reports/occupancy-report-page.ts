import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';

import { ApiError } from '../../../core/models/api-error';
import { ReportRange } from '../../../core/models/report.models';
import { ReportService } from '../../../core/services/report.service';
import { ChartSeries, FsChart } from '../../../shared/charts/fs-chart';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { periodLabel } from './report-labels';
import { ReportToolbar, presetRange } from './report-toolbar';

/** Reporte de tasa de ocupación (PRD-10 HU-10-04): histórico desde snapshots y estado actual por categoría. */
@Component({
  selector: 'fs-occupancy-report-page',
  imports: [DecimalPipe, MatProgressBarModule, MatTableModule, PageHeader, ReportToolbar, FsChart, LimaDatePipe],
  template: `
    <fs-page-header title="Reportes" subtitle="Ocupación, ingresos y morosidad de la operación" />
    <fs-report-toolbar kind="occupancy" [(range)]="range" />

    @if (report.isLoading() && !report.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando reporte" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }
    @if (report.hasValue()) {
      @let r = report.value();
      <section class="kpis" aria-label="Resumen de ocupación">
        <div class="kpi fs-card">
          <span class="kpi-label">Ocupación actual</span>
          <span class="kpi-value fs-numeric">{{ r.currentOccupancyPct | number: '1.0-1' }} %</span>
          <span class="kpi-note">Vehículos alquilados hoy</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Promedio del rango</span>
          <span class="kpi-value fs-numeric">{{ r.average === null ? '—' : (r.average | number: '1.0-1') + ' %' }}</span>
          <span class="kpi-note fs-numeric">{{ r.series.length }} {{ r.series.length === 1 ? 'periodo' : 'periodos' }}</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Máximo</span>
          <span class="kpi-value fs-numeric">{{ r.max === null ? '—' : (r.max | number: '1.0-1') + ' %' }}</span>
        </div>
        <div class="kpi fs-card">
          <span class="kpi-label">Mínimo</span>
          <span class="kpi-value fs-numeric">{{ r.min === null ? '—' : (r.min | number: '1.0-1') + ' %' }}</span>
        </div>
      </section>

      <div class="grid">
        <section class="panel fs-card" aria-labelledby="trend-title">
          <h2 id="trend-title">Evolución de la ocupación</h2>
          @if (r.series.length) {
            <fs-chart [labels]="labels()" [series]="series()" [format]="pct" [yMax]="100" [summary]="summary()" />
          } @else {
            <p class="empty-chart">Sin datos históricos en este rango. Los snapshots se guardan cada día a la 01:30.</p>
          }
          @if (r.series.length) {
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
                  <ng-container matColumnDef="value">
                    <th mat-header-cell *matHeaderCellDef class="num">Ocupación</th>
                    <td mat-cell *matCellDef="let p" class="num fs-numeric">{{ p.value | number: '1.2-2' }} %</td>
                  </ng-container>
                  <tr mat-header-row *matHeaderRowDef="['period', 'value']; sticky: true"></tr>
                  <tr mat-row *matRowDef="let row; columns: ['period', 'value']"></tr>
                </table>
              </div>
            </details>
          }
        </section>

        <section class="panel fs-card" aria-labelledby="category-title">
          <h2 id="category-title">Hoy por categoría</h2>
          <ul class="bars">
            @for (c of r.byCategory; track c.category) {
              <li>
                <span>{{ c.category }}</span>
                <span class="fs-numeric">{{ c.rented }}/{{ c.total }} · <strong>{{ c.occupancyPct | number: '1.0-1' }} %</strong></span>
                <span class="track" aria-hidden="true"><span [style.width.%]="c.occupancyPct"></span></span>
              </li>
            } @empty {
              <li class="muted">Sin vehículos activos.</li>
            }
          </ul>
        </section>
      </div>
    }
  `,
  styleUrl: './report-shared.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OccupancyReportPage {
  private readonly reports = inject(ReportService);

  protected readonly range = signal<ReportRange | null>(presetRange('last30'));
  protected readonly pct = (value: number) => `${Math.round(value)} %`;

  protected readonly report = rxResource({
    params: () => this.range()!,
    stream: ({ params }) => this.reports.occupancy(params),
  });
  protected readonly loadError = computed(() => {
    const error = this.report.error();
    return error ? ApiError.from(error).detail : '';
  });
  protected readonly labels = computed(() => {
    const r = this.report.hasValue() ? this.report.value() : null;
    return r ? r.series.map((p) => periodLabel(p.periodStart, r.groupBy)) : [];
  });
  protected readonly series = computed<ChartSeries[]>(() => [
    {
      label: 'Ocupación',
      data: this.report.hasValue() ? this.report.value().series.map((p) => p.value) : [],
      color: '--fs-warning',
      fill: true,
    },
  ]);
  protected readonly summary = computed(() => {
    if (!this.report.hasValue()) {
      return '';
    }
    const r = this.report.value();
    return `Ocupación entre ${r.min ?? 0} % y ${r.max ?? 0} %, promedio ${r.average ?? 0} %.`;
  });
}
