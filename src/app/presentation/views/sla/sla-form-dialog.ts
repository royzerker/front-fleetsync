import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { ApiError } from '../../../core/models/api-error';
import {
  ContractSla,
  MEASUREMENT_PERIOD_LABELS,
  MeasurementPeriod,
  OPERATOR_SYMBOLS,
} from '../../../core/models/sla.models';
import { NotificationService } from '../../../core/services/notification.service';
import { SlaService } from '../../../core/services/sla.service';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';

export interface SlaFormData {
  contractId: string;
  /** SLA a editar (solo sin mediciones). */
  sla?: ContractSla;
  /** Métricas que el contrato ya tiene: no se ofrecen (una por contrato). */
  usedMetricIds: string[];
}

/** Agregar o editar un SLA del contrato (PRD-07 HU-07-02, RN-07-03). */
@Component({
  selector: 'fs-sla-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule,
    MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>{{ editing ? 'Editar SLA' : 'Agregar SLA' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="fs-form-grid">
          <mat-form-field class="fs-full">
            <mat-label>Métrica</mat-label>
            <mat-select formControlName="slaMetricId">
              @for (m of availableMetrics(); track m.id) {
                <mat-option [value]="m.id">{{ m.name }}</mat-option>
              }
            </mat-select>
            @if (metric(); as m) {
              <mat-hint>{{ m.description }} · {{ m.automatic ? 'Se mide automáticamente cada día' : 'Se registra a mano' }}</mat-hint>
            }
            <mat-error>{{ error('slaMetricId', 'La métrica') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Umbral</mat-label>
            <span matTextPrefix class="affix prefix">{{ metric() ? symbols[metric()!.operatorSymbol] : '' }}</span>
            <span matTextSuffix class="affix suffix">{{ metric()?.unit ?? '' }}</span>
            <input matInput type="number" step="0.01" formControlName="thresholdValue" />
            <mat-hint>{{ thresholdHint() }}</mat-hint>
            <mat-error>{{ error('thresholdValue', 'El umbral') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Periodo de medición</mat-label>
            <mat-select formControlName="measurementPeriod">
              @for (p of periods; track p) {
                <mat-option [value]="p">{{ periodLabels[p] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Penalidad por incumplimiento</mat-label>
            <input matInput type="number" step="0.01" min="0" max="100" formControlName="penaltyPct" />
            <span matTextSuffix class="affix suffix">%</span>
            <mat-hint>Descuento sobre el alquiler del periodo medido</mat-hint>
            <mat-error>{{ error('penaltyPct', 'La penalidad') }}</mat-error>
          </mat-form-field>
        </div>
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { {{ editing ? 'Guardar' : 'Agregar' }} }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .affix { color: var(--fs-text-muted); }
    .prefix:not(:empty) { margin-right: 4px; }
    .suffix:not(:empty) { margin-left: 4px; }
    .form-error { margin: var(--fs-space-2) 0 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlaFormDialog {
  private readonly slaService = inject(SlaService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<SlaFormDialog, ContractSla>);
  protected readonly data = inject<SlaFormData>(MAT_DIALOG_DATA);

  protected readonly editing = !!this.data.sla;
  protected readonly periodLabels = MEASUREMENT_PERIOD_LABELS;
  protected readonly periods = Object.keys(MEASUREMENT_PERIOD_LABELS) as MeasurementPeriod[];
  protected readonly symbols = OPERATOR_SYMBOLS;
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly metrics = rxResource({ stream: () => this.slaService.metrics() });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    slaMetricId: [this.data.sla?.metric.id ?? '', Validators.required],
    thresholdValue: [this.data.sla?.thresholdValue ?? (null as number | null), [Validators.required, Validators.min(0)]],
    measurementPeriod: [this.data.sla?.measurementPeriod ?? ('MENSUAL' as MeasurementPeriod), Validators.required],
    penaltyPct: [this.data.sla?.penaltyPct ?? 0, [Validators.required, Validators.min(0), Validators.max(100)]],
  });

  private readonly metricId = toSignal(this.form.controls.slaMetricId.valueChanges, {
    initialValue: this.form.controls.slaMetricId.value,
  });

  protected readonly availableMetrics = computed(() =>
    (this.metrics.value() ?? []).filter((m) => m.id === this.data.sla?.metric.id || !this.data.usedMetricIds.includes(m.id)),
  );
  protected readonly metric = computed(() => (this.metrics.value() ?? []).find((m) => m.id === this.metricId()) ?? null);
  protected readonly thresholdHint = computed(() => {
    const m = this.metric();
    if (!m) {
      return '';
    }
    return m.unit === '%' ? 'Entre 0 y 100' : `Mayor que 0 ${m.unit}`;
  });

  constructor() {
    if (this.editing) {
      this.form.controls.slaMetricId.disable();
    }
  }

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body = { thresholdValue: Number(v.thresholdValue), measurementPeriod: v.measurementPeriod, penaltyPct: Number(v.penaltyPct) };
    this.saving.set(true);
    this.errorMessage.set('');
    const save$ = this.data.sla
      ? this.slaService.update(this.data.sla.id, body)
      : this.slaService.create(this.data.contractId, { ...body, slaMetricId: v.slaMetricId });
    save$.subscribe({
      next: (saved) => {
        this.notifications.success(this.editing ? 'SLA actualizado' : `SLA de ${saved.metric.name.toLowerCase()} agregado`);
        this.dialogRef.close(saved);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'INVALID_THRESHOLD') {
          this.form.controls.thresholdValue.setErrors({ server: error.detail });
          this.form.controls.thresholdValue.markAsTouched();
          return;
        }
        const unmatched = applyServerErrors(this.form, error);
        this.errorMessage.set(unmatched[0] ?? (error.fieldErrors.length ? '' : error.detail));
      },
    });
  }
}
