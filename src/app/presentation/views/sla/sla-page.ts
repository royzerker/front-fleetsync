import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';

import { ApiError } from '../../../core/models/api-error';
import { ComplianceRecord, OPERATOR_SYMBOLS, formatMeasure } from '../../../core/models/sla.models';
import { SlaService } from '../../../core/services/sla.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { toIsoDate } from '../../../shared/forms/dates';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

type Compliance = '' | 'true' | 'false';
const MONTHS = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

/** Cumplimiento de SLA del mes: indicadores y mediciones con filtros (PRD-07 HU-07-06). */
@Component({
  selector: 'fs-sla-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    PageHeader,
    StatusBadge,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './sla-page.html',
  styleUrl: './sla-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlaPage {
  private readonly slaService = inject(SlaService);
  private readonly router = inject(Router);

  protected readonly columns = ['measurement', 'client', 'period', 'value', 'status', 'penalty'];
  protected readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly compliance = signal<Compliance>('');
  protected readonly metricCode = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);

  protected readonly monthLabel = computed(() => {
    const label = MONTHS.format(this.month());
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
  protected readonly isCurrentMonth = computed(() => {
    const now = new Date();
    return this.month().getFullYear() === now.getFullYear() && this.month().getMonth() === now.getMonth();
  });

  private readonly filter = computed(() => {
    const m = this.month();
    return {
      from: toIsoDate(m),
      to: toIsoDate(new Date(m.getFullYear(), m.getMonth() + 1, 0)),
      compliant: this.compliance() === '' ? null : this.compliance() === 'true',
      metricCode: this.metricCode() || null,
    };
  });

  protected readonly metrics = rxResource({ stream: () => this.slaService.metrics() });
  protected readonly summary = rxResource({
    params: () => ({ from: this.filter().from, to: this.filter().to, metricCode: this.filter().metricCode }),
    stream: ({ params }) => this.slaService.summary(params),
  });
  protected readonly result = rxResource({
    params: () => ({ ...this.filter(), page: this.pageIndex(), size: this.pageSize(), sort: 'periodEnd,desc' }),
    stream: ({ params }) => this.slaService.search(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected shiftMonth(delta: number): void {
    const m = this.month();
    this.month.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
    this.pageIndex.set(0);
  }

  protected setCompliance(value: Compliance): void {
    this.compliance.set(value);
    this.pageIndex.set(0);
  }

  protected setMetric(value: string): void {
    this.metricCode.set(value);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected measure(r: ComplianceRecord): string {
    return formatMeasure(r.measuredValue, r.unit);
  }

  protected threshold(r: ComplianceRecord): string {
    return `${OPERATOR_SYMBOLS[r.operatorSymbol] ?? r.operatorSymbol} ${formatMeasure(r.thresholdValue, r.unit)}`;
  }

  protected open(r: ComplianceRecord): void {
    this.router.navigate(['/contratos', r.contractId]);
  }
}
