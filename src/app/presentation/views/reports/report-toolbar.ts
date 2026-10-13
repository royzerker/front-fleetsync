import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { ApiError } from '../../../core/models/api-error';
import { GROUP_BY_LABELS, PeriodType, ReportKind, ReportRange } from '../../../core/models/report.models';
import { saveBlob } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ReportService } from '../../../core/services/report.service';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';

export type RangePreset = 'last30' | 'month' | 'quarter' | 'year';

const PRESETS: { key: RangePreset; label: string }[] = [
  { key: 'last30', label: 'Últimos 30 días' },
  { key: 'month', label: 'Este mes' },
  { key: 'quarter', label: 'Últimos 3 meses' },
  { key: 'year', label: 'Este año' },
];

/** Rango de un atajo con la agrupación que mejor se lee (RN-10-04: diaria hasta 92 días). */
export function presetRange(preset: RangePreset, today = new Date()): ReportRange {
  const y = today.getFullYear();
  const m = today.getMonth();
  const to = toIsoDate(today)!;
  switch (preset) {
    case 'month':
      return { from: toIsoDate(new Date(y, m, 1))!, to, groupBy: 'DIARIO' };
    case 'quarter':
      return { from: toIsoDate(new Date(y, m - 2, 1))!, to, groupBy: 'SEMANAL' };
    case 'year':
      return { from: toIsoDate(new Date(y, 0, 1))!, to, groupBy: 'MENSUAL' };
    default:
      return { from: toIsoDate(new Date(y, m, today.getDate() - 29))!, to, groupBy: 'DIARIO' };
  }
}

/** Pestañas de reportes, rango con atajos, agrupación y "Exportar CSV" (PRD-10 §9). */
@Component({
  selector: 'fs-report-toolbar',
  imports: [FormsModule, RouterLink, RouterLinkActive, MatTabsModule, MatButtonModule, MatButtonToggleModule,
    MatDatepickerModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule,
    HasPermissionDirective],
  template: `
    <nav mat-tab-nav-bar [tabPanel]="panel" class="tabs" aria-label="Reportes">
      @for (t of tabs; track t.route) {
        <a mat-tab-link [routerLink]="t.route" routerLinkActive #rla="routerLinkActive" [active]="rla.isActive">{{ t.label }}</a>
      }
    </nav>
    <mat-tab-nav-panel #panel />
    <div class="fs-toolbar bar">
      @if (range()) {
        <mat-form-field class="preset-select">
          <mat-label>Periodo</mat-label>
          <mat-select [ngModel]="preset()" (ngModelChange)="applyPreset($event)">
            @for (p of presets; track p.key) {
              <mat-option [value]="p.key">{{ p.label }}</mat-option>
            }
            @if (!preset()) {
              <mat-option [value]="null" disabled>Personalizado</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-button-toggle-group class="preset-toggle" [value]="preset()" (change)="applyPreset($event.value)" aria-label="Periodo" hideSingleSelectionIndicator>
          @for (p of presets; track p.key) {
            <mat-button-toggle [value]="p.key">{{ p.label }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
        <mat-form-field class="dates">
          <mat-label>Rango</mat-label>
          <mat-date-range-input [rangePicker]="picker">
            <input matStartDate placeholder="Desde" [ngModel]="fromDate()" (ngModelChange)="pendingFrom.set($event)" />
            <input matEndDate placeholder="Hasta" [ngModel]="toDate()" (ngModelChange)="setTo($event)" />
          </mat-date-range-input>
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-date-range-picker #picker />
        </mat-form-field>
        <mat-form-field class="group">
          <mat-label>Agrupar</mat-label>
          <mat-select [ngModel]="range()!.groupBy" (ngModelChange)="setGroupBy($event)">
            @for (g of groupOptions; track g) {
              <mat-option [value]="g">{{ groupLabels[g] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
      <span class="spacer"></span>
      <button mat-stroked-button type="button" *fsHasPermission="'report.export'" (click)="exportCsv()" [disabled]="exporting()">
        @if (exporting()) { <mat-spinner diameter="16" /> } @else { <mat-icon>download</mat-icon> }
        Exportar CSV
      </button>
    </div>
  `,
  styles: `
    .tabs { margin-bottom: var(--fs-space-4); }
    .bar { align-items: center; }
    .dates { width: 250px; }
    .group { width: 150px; }
    .spacer { flex: 1; }
    button mat-spinner { display: inline-block; margin-right: 8px; }
    .preset-select { display: none; }
    @media (max-width: 599.98px) {
      .dates, .group, .preset-select { width: 100%; }
      .preset-select { display: block; }
      .preset-toggle, .spacer { display: none; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportToolbar {
  private readonly reports = inject(ReportService);
  private readonly notifications = inject(NotificationService);

  readonly kind = input.required<ReportKind>();
  /** Rango del reporte; null en reportes sin rango (morosos: estado actual). */
  readonly range = model<ReportRange | null>(null);

  protected readonly tabs = [
    { route: '/reportes/ocupacion', label: 'Ocupación' },
    { route: '/reportes/ingresos', label: 'Ingresos' },
    { route: '/reportes/morosos', label: 'Clientes morosos' },
  ];
  protected readonly presets = PRESETS;
  protected readonly groupLabels = GROUP_BY_LABELS;
  protected readonly groupOptions = Object.keys(GROUP_BY_LABELS) as (keyof typeof GROUP_BY_LABELS)[];
  protected readonly preset = signal<RangePreset | null>('last30');
  protected readonly exporting = signal(false);
  protected readonly pendingFrom = signal<Date | null>(null);
  protected readonly fromDate = computed(() => fromIsoDate(this.range()?.from));
  protected readonly toDate = computed(() => fromIsoDate(this.range()?.to));

  protected applyPreset(preset: RangePreset): void {
    this.preset.set(preset);
    this.range.set(presetRange(preset));
  }

  /** El rango se aplica al elegir la fecha final (el picker emite inicio y fin por separado). */
  protected setTo(date: Date | null): void {
    const from = this.pendingFrom() ?? this.fromDate();
    if (!from || !date || !this.range()) {
      return;
    }
    const days = Math.round((date.getTime() - from.getTime()) / 86_400_000) + 1;
    const current = this.range()!.groupBy;
    const groupBy: PeriodType = current === 'DIARIO' && days > 92 ? (days > 400 ? 'MENSUAL' : 'SEMANAL') : current;
    this.preset.set(null);
    this.range.set({ from: toIsoDate(from)!, to: toIsoDate(date)!, groupBy });
  }

  protected setGroupBy(groupBy: PeriodType): void {
    this.range.update((r) => (r ? { ...r, groupBy } : r));
  }

  protected exportCsv(): void {
    this.exporting.set(true);
    const range = this.range();
    this.reports.export(this.kind(), range).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const suffix = range ? `${range.from}_${range.to}` : toIsoDate(new Date());
        const names: Record<ReportKind, string> = { occupancy: 'ocupacion', revenue: 'ingresos', 'delinquent-clients': 'morosos' };
        saveBlob(blob, `${names[this.kind()]}-${suffix}.csv`);
      },
      error: (error: ApiError) => {
        this.exporting.set(false);
        this.notifications.error(error.detail);
      },
    });
  }
}
