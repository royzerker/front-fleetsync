import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiError } from '../../../core/models/api-error';
import { Maintenance } from '../../../core/models/maintenance.models';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';

/** Completar mantenimiento (PRD-05 HU-05-03): costo, km, próximo servicio y destino del vehículo. */
@Component({
  selector: 'fs-maintenance-complete-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatCheckboxModule, MatButtonModule,
    MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>Completar mantenimiento</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="context"><strong>{{ m.plate }}</strong> · {{ m.vehicleName }} · {{ m.workshopName ?? 'Sin taller' }}</p>
        <div class="fs-form-grid">
          <mat-form-field>
            <mat-label>Costo (S/)</mat-label>
            <input matInput type="number" min="0" step="0.01" formControlName="cost" />
            <mat-error>Ingresa un monto válido</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Kilometraje</mat-label>
            <input matInput type="number" min="0" formControlName="mileageKm" />
            <span matTextSuffix>km</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Próximo servicio</mat-label>
            <input matInput type="number" min="1" formControlName="nextServiceKm" />
            <span matTextSuffix>km</span>
          </mat-form-field>
          <mat-form-field class="fs-full">
            <mat-label>Notas del trabajo realizado</mat-label>
            <textarea matInput rows="2" formControlName="notes" maxlength="500"></textarea>
          </mat-form-field>
        </div>
        <mat-checkbox formControlName="outOfService">Dejar el vehículo fuera de servicio</mat-checkbox>
        @if (form.controls.outOfService.value) {
          <mat-form-field class="full">
            <mat-label>Motivo</mat-label>
            <input matInput formControlName="outOfServiceReason" maxlength="255" />
            <mat-error>Indica el motivo</mat-error>
          </mat-form-field>
        } @else {
          <p class="hint">El vehículo vuelve a Disponible si no tiene otro mantenimiento en proceso.</p>
        }
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { Completar }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .context { margin: 0 0 var(--fs-space-4); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    mat-checkbox { display: block; margin-left: -8px; }
    .full { width: 100%; margin-top: var(--fs-space-2); }
    .hint { margin: var(--fs-space-1) 0 0; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .form-error { margin: var(--fs-space-2) 0 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceCompleteDialog {
  private readonly maintenance = inject(MaintenanceService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<MaintenanceCompleteDialog, Maintenance>);
  protected readonly m = inject<{ maintenance: Maintenance }>(MAT_DIALOG_DATA).maintenance;
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).group({
    cost: [null as number | null, Validators.min(0)],
    mileageKm: [this.m.mileageKm as number | null, Validators.min(0)],
    nextServiceKm: [this.m.nextServiceKm as number | null, Validators.min(1)],
    notes: [''],
    outOfService: [false],
    outOfServiceReason: [''],
  });

  protected submit(): void {
    const v = this.form.getRawValue();
    if (v.outOfService && !v.outOfServiceReason?.trim()) {
      this.form.controls.outOfServiceReason.setErrors({ required: true });
      this.form.controls.outOfServiceReason.markAsTouched();
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.maintenance
      .complete(this.m.id, {
        cost: v.cost ?? null,
        mileageKm: v.mileageKm ?? null,
        nextServiceKm: v.nextServiceKm || null,
        notes: v.notes?.trim() || null,
        outOfService: !!v.outOfService,
        outOfServiceReason: v.outOfService ? v.outOfServiceReason!.trim() : null,
      })
      .subscribe({
        next: (done) => {
          this.notifications.success(`Mantenimiento completado. ${done.plate}: ${done.vehicleStatus === 'DISPONIBLE' ? 'disponible' : 'sigue sin estar disponible'}.`);
          this.dialogRef.close(done);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          this.errorMessage.set(error.detail);
        },
      });
  }
}
