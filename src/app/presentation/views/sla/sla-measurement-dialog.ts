import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiError } from '../../../core/models/api-error';
import { ComplianceRecord, ContractSla, defaultPeriod, evaluate, formatThreshold } from '../../../core/models/sla.models';
import { NotificationService } from '../../../core/services/notification.service';
import { SlaService } from '../../../core/services/sla.service';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';

export interface SlaMeasurementData {
  sla: ContractSla;
  /** Rango permitido: inicio del contrato y último día medible (devolución u hoy). */
  minDate: string;
  maxDate: string;
}

/**
 * Medición manual de un SLA sin fuente automática (PRD-07 HU-07-04). El cumplimiento
 * lo calcula el backend; aquí solo se anticipa para que el operador lo vea.
 */
@Component({
  selector: 'fs-sla-measurement-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatButtonModule,
    MatIconModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>Registrar medición</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="context">
          <strong>{{ sla.metric.name }}</strong>
          <span>Acuerdo: {{ threshold }}</span>
        </p>
        <div class="fs-form-grid">
          <mat-form-field>
            <mat-label>Desde</mat-label>
            <input matInput [matDatepicker]="from" formControlName="periodStart" [min]="minDate" [max]="maxDate" />
            <mat-datepicker-toggle matIconSuffix [for]="from" />
            <mat-datepicker #from />
            <mat-error>{{ error('periodStart', 'La fecha de inicio') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Hasta</mat-label>
            <input matInput [matDatepicker]="to" formControlName="periodEnd" [min]="minDate" [max]="maxDate" />
            <mat-datepicker-toggle matIconSuffix [for]="to" />
            <mat-datepicker #to />
            <mat-error>{{ error('periodEnd', 'La fecha de fin') }}</mat-error>
          </mat-form-field>
          <mat-form-field class="fs-full">
            <mat-label>Valor medido</mat-label>
            <input matInput type="number" step="0.01" min="0" formControlName="measuredValue" />
            <span matTextSuffix class="affix">{{ sla.metric.unit }}</span>
            <mat-error>{{ error('measuredValue', 'El valor medido') }}</mat-error>
          </mat-form-field>
          <mat-form-field class="fs-full">
            <mat-label>Notas</mat-label>
            <textarea matInput rows="2" formControlName="notes" maxlength="255"
              placeholder="Ej.: reemplazo entregado 30 h después de la falla"></textarea>
          </mat-form-field>
        </div>
        @if (preview(); as p) {
          <div class="preview" [class.breach]="!p.compliant" role="status">
            <mat-icon aria-hidden="true">{{ p.compliant ? 'check_circle' : 'error' }}</mat-icon>
            <span>
              {{ p.compliant ? 'Cumple el acuerdo.' : 'Incumple el acuerdo: se generará una alerta.' }}
              @if (!p.compliant && sla.penaltyPct > 0) {
                Se descontará el {{ sla.penaltyPct }} % del alquiler del periodo.
              }
            </span>
          </div>
        }
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { Registrar }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .context { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--fs-space-2); margin: 0 0 var(--fs-space-4);
      padding: var(--fs-space-3); border-radius: var(--fs-radius-sm); background: var(--fs-surface-muted); font-size: var(--fs-text-sm); }
    .context span { color: var(--fs-text-muted); }
    .affix { margin-left: 4px; color: var(--fs-text-muted); }
    .preview { display: flex; gap: var(--fs-space-2); align-items: flex-start; padding: var(--fs-space-3);
      border-radius: var(--fs-radius-sm); background: var(--fs-success-soft); font-size: var(--fs-text-sm); }
    .preview mat-icon { flex: none; color: var(--fs-success); }
    .preview.breach { background: var(--fs-danger-soft); }
    .preview.breach mat-icon { color: var(--fs-danger); }
    .form-error { margin: var(--fs-space-2) 0 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlaMeasurementDialog {
  private readonly slaService = inject(SlaService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<SlaMeasurementDialog, ComplianceRecord>);
  private readonly data = inject<SlaMeasurementData>(MAT_DIALOG_DATA);

  protected readonly sla = this.data.sla;
  protected readonly minDate = fromIsoDate(this.data.minDate);
  protected readonly maxDate = fromIsoDate(this.data.maxDate);
  protected readonly threshold = formatThreshold(this.sla.metric.operatorSymbol, this.sla.thresholdValue, this.sla.metric.unit);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  private readonly suggested = defaultPeriod(this.sla.measurementPeriod, this.data.minDate, this.data.maxDate);

  protected readonly form = inject(FormBuilder).group({
    periodStart: [fromIsoDate(this.suggested.start), Validators.required],
    periodEnd: [fromIsoDate(this.suggested.end), Validators.required],
    measuredValue: [null as number | null, [Validators.required, Validators.min(0)]],
    notes: [''],
  });

  private readonly measured = toSignal(this.form.controls.measuredValue.valueChanges, { initialValue: null });
  protected readonly preview = computed(() => {
    const value = this.measured();
    if (value === null || value === undefined || `${value}` === '' || Number.isNaN(Number(value))) {
      return null;
    }
    return { compliant: evaluate(this.sla.metric.operatorSymbol, Number(value), this.sla.thresholdValue) };
  });

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set('');
    this.slaService
      .recordManual(this.sla.id, {
        periodStart: toIsoDate(v.periodStart)!,
        periodEnd: toIsoDate(v.periodEnd)!,
        measuredValue: Number(v.measuredValue),
        notes: v.notes?.trim() || null,
      })
      .subscribe({
        next: (record) => {
          if (record.compliant) {
            this.notifications.success('Medición registrada: cumple');
          } else {
            this.notifications.error('Medición registrada: incumple el SLA');
          }
          this.dialogRef.close(record);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          const unmatched = applyServerErrors(this.form, error);
          this.errorMessage.set(unmatched[0] ?? (error.fieldErrors.length ? '' : error.detail));
        },
      });
  }
}
