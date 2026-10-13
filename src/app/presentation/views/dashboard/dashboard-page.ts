import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, merge } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ALERT_TYPE_LABELS, Alert, alertLinkRoute } from '../../../core/models/alert.models';
import { ApiError } from '../../../core/models/api-error';
import { VEHICLE_STATUS_LABELS, VehicleStatus } from '../../../core/models/fleet.models';
import { KpisChangedMessage, variationPct } from '../../../core/models/report.models';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { ReportService } from '../../../core/services/report.service';
import { ChartSeries, FsChart } from '../../../shared/charts/fs-chart';
import { LiveIndicator } from '../../../shared/components/live-indicator/live-indicator';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { MONTH_ABBR } from '../reports/report-labels';

const PEN_SHORT = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 0 });
const FLEET_ORDER: VehicleStatus[] = ['ALQUILADO', 'DISPONIBLE', 'MANTENIMIENTO', 'FUERA_DE_SERVICIO'];
const FLEET_TOKENS: Record<string, string> = {
  ALQUILADO: 'var(--fs-warning)',
  DISPONIBLE: 'var(--fs-success)',
  MANTENIMIENTO: 'var(--fs-info)',
  FUERA_DE_SERVICIO: 'var(--fs-danger)',
};

/**
 * Inicio del personal con los KPIs en vivo (PRD-10 HU-10-01 y HU-10-02, Fig. 13). Cada
 * `KPIS_CHANGED` en `/topic/dashboard.kpis` recarga con debounce de 2 s; al reconectar
 * también se recarga para no perder cambios.
 */
@Component({
  selector: 'fs-dashboard-page',
  imports: [
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    PageHeader,
    LiveIndicator,
    StatusBadge,
    FsChart,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly reports = inject(ReportService);
  private readonly auth = inject(AuthService);
  private readonly realtime = inject(RealtimeService);

  protected readonly typeLabels = ALERT_TYPE_LABELS;
  protected readonly statusLabels: Record<string, string> = VEHICLE_STATUS_LABELS;
  protected readonly fleetOrder = FLEET_ORDER;
  protected readonly fleetTokens = FLEET_TOKENS;
  protected readonly penShort = (value: number) => PEN_SHORT.format(value);

  protected readonly firstName = computed(() => this.auth.user()?.fullName.split(' ')[0] ?? '');
  /** `reload()` conserva los datos visibles mientras recarga (sin parpadeo). */
  protected readonly dashboard = rxResource({ stream: () => this.reports.dashboard() });
  protected readonly data = computed(() => (this.dashboard.hasValue() ? this.dashboard.value() : null));
  protected readonly loadError = computed(() => {
    const error = this.dashboard.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly revenueVariation = computed(() => {
    const d = this.data();
    return d && d.revenueThisMonth !== null && d.revenuePreviousMonthToDate !== null
      ? variationPct(d.revenueThisMonth, d.revenuePreviousMonthToDate)
      : null;
  });
  protected readonly chartLabels = computed(() =>
    (this.data()?.revenueLast6Months ?? []).map((m) => {
      const month = MONTH_ABBR[Number(m.period.split('-')[1]) - 1];
      return month.charAt(0).toUpperCase() + month.slice(1);
    }),
  );
  protected readonly chartSeries = computed<ChartSeries[]>(() => [
    { label: 'Cobrado', data: (this.data()?.revenueLast6Months ?? []).map((m) => m.amount), color: '--fs-primary' },
  ]);
  protected readonly chartSummary = computed(() =>
    (this.data()?.revenueLast6Months ?? []).map((m, i) => `${this.chartLabels()[i]}: ${PEN_SHORT.format(m.amount)}`).join(', '),
  );
  protected readonly canExploreReports = computed(() => this.auth.hasPermission('report.read'));

  constructor() {
    // HU-10-02: aviso liviano + recarga por REST; varios avisos seguidos se agrupan.
    merge(this.realtime.watch<KpisChangedMessage>('/topic/dashboard.kpis'), this.realtime.connected$)
      .pipe(debounceTime(2000), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.dashboard.reload());
  }

  protected fleetShare(status: string): number {
    const d = this.data();
    return d?.fleetByStatus && d.fleetTotal ? ((d.fleetByStatus[status] ?? 0) / d.fleetTotal) * 100 : 0;
  }

  protected alertRoute(alert: Alert): string[] | null {
    return alertLinkRoute(alert.link, 'staff');
  }

  protected reload(): void {
    this.dashboard.reload();
  }
}
