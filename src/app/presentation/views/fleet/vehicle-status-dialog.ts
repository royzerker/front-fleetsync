import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ApiError } from '../../../core/models/api-error';
import { MANUAL_STATUSES, VEHICLE_STATUS_LABELS, VehicleStatus } from '../../../core/models/fleet.models';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { controlError } from '../../../shared/forms/form-errors';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

/** Frase de confirmación por estado (concordancia en español). */
const STATUS_PHRASES: Record<VehicleStatus, string> = {
  DISPONIBLE: 'ya está disponible',
  ALQUILADO: 'está alquilado',
  MANTENIMIENTO: 'pasó a mantenimiento',
  FUERA_DE_SERVICIO: 'quedó fuera de servicio',
};

export interface VehicleStatusDialogData {
  vehicle: {
    id: string;
    plate: string;
    brandName: string;
    modelName: string;
    manufactureYear: number;
    status: VehicleStatus;
  };
}

/**
 * Cambio manual de estado (Fig. 19, PRD-03 HU-03-05). ALQUILADO se muestra
 * deshabilitado: solo lo asigna la entrega de un contrato (RN-03-04).
 */
@Component({
  selector: 'fs-vehicle-status-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    StatusBadge,
  ],
  template: `
    <h2 mat-dialog-title>Actualizar estado</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="current">
          <span>
            <strong>{{ vehicle.brandName }} {{ vehicle.modelName }} {{ vehicle.manufactureYear }}</strong>
            <span class="plate">{{ vehicle.plate }}</span>
          </span>
          <span class="current-status">Actual: <fs-status-badge [status]="vehicle.status" /></span>
        </div>

        <p class="label" id="status-label">Nuevo estado</p>
        <mat-button-toggle-group formControlName="status" aria-labelledby="status-label" class="statuses">
          @for (code of allStatuses; track code) {
            <mat-button-toggle
              [value]="code"
              [disabled]="!isSelectable(code)"
              [matTooltip]="code === 'ALQUILADO' ? 'Se asigna al entregar un contrato' : ''"
            >
              {{ labels[code] }}
            </mat-button-toggle>
          }
        </mat-button-toggle-group>

        <mat-form-field class="reason">
          <mat-label>Motivo</mat-label>
          <textarea matInput formControlName="reason" rows="3" maxlength="255" placeholder="Ej. Mantenimiento preventivo programado"></textarea>
          <mat-hint align="end">{{ form.controls.reason.value.length }}/255</mat-hint>
          <mat-error>{{ reasonError() }}</mat-error>
        </mat-form-field>

        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving() || form.invalid">
          @if (saving()) {
            <mat-spinner diameter="18" />
          } @else {
            Actualizar estado
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .current {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--fs-space-2);
      padding: var(--fs-space-3); border: 1px solid var(--fs-border); border-radius: var(--fs-radius-sm);
      background: var(--fs-surface-muted); margin-bottom: var(--fs-space-4);
    }
    .plate { margin-left: var(--fs-space-2); color: var(--fs-text-muted); letter-spacing: 0.04em; }
    .current-status { display: inline-flex; gap: var(--fs-space-2); align-items: center; font-size: var(--fs-text-sm); color: var(--fs-text-muted); }
    .label { margin: 0 0 var(--fs-space-2); font-size: var(--fs-text-sm); color: var(--fs-text-muted); }
    .statuses { display: flex; flex-wrap: wrap; margin-bottom: var(--fs-space-4); }
    .statuses mat-button-toggle { flex: 1 1 auto; }
    .reason { width: 100%; }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleStatusDialog {
  private readonly vehicles = inject(VehicleService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<VehicleStatusDialog>);
  protected readonly vehicle = inject<VehicleStatusDialogData>(MAT_DIALOG_DATA).vehicle;

  protected readonly labels = VEHICLE_STATUS_LABELS;
  protected readonly allStatuses = Object.keys(VEHICLE_STATUS_LABELS) as VehicleStatus[];
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    status: [null as VehicleStatus | null, Validators.required],
    reason: ['', [Validators.required, Validators.maxLength(255)]],
  });

  protected isSelectable(status: VehicleStatus): boolean {
    return MANUAL_STATUSES.includes(status) && status !== this.vehicle.status;
  }

  protected reasonError(): string {
    return controlError(this.form.controls.reason, 'El motivo');
  }

  protected submit(): void {
    const { status, reason } = this.form.getRawValue();
    if (this.form.invalid || !status) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.vehicles.changeStatus(this.vehicle.id, status, reason.trim()).subscribe({
      next: () => {
        this.notifications.success(`${this.vehicle.plate} ${STATUS_PHRASES[status]}`);
        this.dialogRef.close(true);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.errorMessage.set(error.detail);
      },
    });
  }
}
