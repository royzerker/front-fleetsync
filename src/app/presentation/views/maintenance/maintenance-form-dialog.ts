import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { ApiError } from '../../../core/models/api-error';
import { MAINTENANCE_TYPE_LABELS, Maintenance, MaintenanceType } from '../../../core/models/maintenance.models';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';

export interface MaintenanceFormData {
  /** Mantenimiento a editar (solo PROGRAMADO). */
  maintenance?: Maintenance;
  /** Vehículo preseleccionado (desde el detalle del vehículo). */
  vehicleId?: string;
  /** Fecha preseleccionada (clic en el calendario). */
  date?: Date;
}

/**
 * Programar o editar un mantenimiento (PRD-05 HU-05-01). Si la fecha cae dentro de
 * un contrato del vehículo, el backend lo advierte y el operador confirma.
 */
@Component({
  selector: 'fs-maintenance-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatDatepickerModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>{{ editing ? 'Editar mantenimiento' : 'Programar mantenimiento' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="fs-form-grid">
          <mat-form-field class="fs-full">
            <mat-label>Vehículo</mat-label>
            <mat-select formControlName="vehicleId">
              @for (v of vehicles.value()?.content ?? []; track v.id) {
                <mat-option [value]="v.id">{{ v.plate }} · {{ v.brandName }} {{ v.modelName }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ error('vehicleId', 'El vehículo') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Tipo</mat-label>
            <mat-select formControlName="maintenanceType">
              @for (t of types; track t) {
                <mat-option [value]="t">{{ typeLabels[t] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Fecha programada</mat-label>
            <input matInput [matDatepicker]="date" formControlName="scheduledDate" [min]="today" />
            <mat-datepicker-toggle matIconSuffix [for]="date" />
            <mat-datepicker #date />
            <mat-error>{{ error('scheduledDate', 'La fecha') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Taller</mat-label>
            <input matInput formControlName="workshopName" maxlength="150" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Próximo servicio (km)</mat-label>
            <input matInput type="number" min="1" formControlName="nextServiceKm" />
          </mat-form-field>
          <mat-form-field class="fs-full">
            <mat-label>Descripción</mat-label>
            <textarea matInput rows="2" formControlName="description" maxlength="500"></textarea>
          </mat-form-field>
        </div>
        @if (overlap()) {
          <div class="warning" role="alert">
            <mat-icon aria-hidden="true">warning</mat-icon>
            <span>{{ overlap() }}</span>
          </div>
        }
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { {{ overlap() ? 'Programar de todas formas' : editing ? 'Guardar' : 'Programar' }} }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .warning { display: flex; gap: var(--fs-space-2); align-items: flex-start; padding: var(--fs-space-3);
      border-radius: var(--fs-radius-sm); background: var(--fs-warning-soft); font-size: var(--fs-text-sm); }
    .warning mat-icon { flex: none; color: var(--fs-warning); }
    .form-error { margin: var(--fs-space-2) 0 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceFormDialog {
  private readonly maintenance = inject(MaintenanceService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<MaintenanceFormDialog, Maintenance>);
  private readonly vehicleService = inject(VehicleService);
  protected readonly data = inject<MaintenanceFormData>(MAT_DIALOG_DATA);

  protected readonly editing = !!this.data.maintenance;
  protected readonly typeLabels = MAINTENANCE_TYPE_LABELS;
  protected readonly types = Object.keys(MAINTENANCE_TYPE_LABELS) as MaintenanceType[];
  protected readonly today = new Date();
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  /** Advertencia de cruce con un contrato; al reenviar se confirma. */
  protected readonly overlap = signal('');

  protected readonly vehicles = rxResource({
    stream: () => this.vehicleService.list({ active: true, page: 0, size: 100, sort: 'plate,asc' }),
  });

  protected readonly form = inject(FormBuilder).group({
    vehicleId: [this.data.maintenance?.vehicleId ?? this.data.vehicleId ?? '', Validators.required],
    maintenanceType: [this.data.maintenance?.maintenanceType ?? ('PREVENTIVO' as MaintenanceType), Validators.required],
    scheduledDate: [fromIsoDate(this.data.maintenance?.scheduledDate) ?? this.data.date ?? new Date(), Validators.required],
    workshopName: [this.data.maintenance?.workshopName ?? ''],
    description: [this.data.maintenance?.description ?? ''],
    nextServiceKm: [this.data.maintenance?.nextServiceKm ?? (null as number | null), Validators.min(1)],
  });

  constructor() {
    if (this.editing) {
      this.form.controls.vehicleId.disable();
    }
    // Si cambian vehículo o fecha, la advertencia anterior ya no aplica.
    this.form.controls.scheduledDate.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.overlap.set(''));
    this.form.controls.vehicleId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.overlap.set(''));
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
    const request = {
      vehicleId: v.vehicleId!,
      maintenanceType: v.maintenanceType!,
      scheduledDate: toIsoDate(v.scheduledDate)!,
      workshopName: v.workshopName?.trim() || null,
      description: v.description?.trim() || null,
      nextServiceKm: v.nextServiceKm || null,
      confirmOverlap: !!this.overlap(),
    };
    this.saving.set(true);
    this.errorMessage.set('');
    const save$ = this.data.maintenance ? this.maintenance.update(this.data.maintenance.id, request) : this.maintenance.schedule(request);
    save$.subscribe({
      next: (saved) => {
        this.notifications.success(this.editing ? 'Mantenimiento actualizado' : `Mantenimiento de ${saved.plate} programado`);
        this.dialogRef.close(saved);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'MAINTENANCE_OVERLAPS_CONTRACT') {
          this.overlap.set(error.detail);
          return;
        }
        const unmatched = applyServerErrors(this.form, error);
        this.errorMessage.set(unmatched[0] ?? (error.fieldErrors.length ? '' : error.detail));
      },
    });
  }
}
