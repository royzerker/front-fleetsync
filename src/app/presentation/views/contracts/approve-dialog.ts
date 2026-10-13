import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { ApiError } from '../../../core/models/api-error';
import { BILLING_FREQUENCY_LABELS, BillingFrequency, Contract } from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { controlError } from '../../../shared/forms/form-errors';

/**
 * Aprobar una solicitud (PRD-06 HU-06-03): el operador confirma o ajusta garantía,
 * frecuencia de facturación, límite de km y tarifa por km extra. No cambia tarifa,
 * vehículo ni fechas (RN-06-10).
 */
@Component({
  selector: 'fs-approve-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule,
    MatProgressSpinnerModule, PenCurrencyPipe],
  template: `
    <h2 mat-dialog-title>Aprobar solicitud</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="summary">
          <strong>{{ contract.contractNumber }}</strong> · {{ contract.clientName }} · {{ contract.vehicleName }} {{ contract.plate }}
          <br />
          <span class="fs-numeric">{{ contract.days }} días × {{ contract.dailyRate | penCurrency }} = {{ contract.totalAmount | penCurrency }}</span>
        </p>
        <div class="fs-form-grid">
          <mat-form-field>
            <mat-label>Facturación</mat-label>
            <mat-select formControlName="billingFrequency">
              @for (option of frequencies; track option) {
                <mat-option [value]="option">{{ frequencyLabels[option] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Garantía (S/)</mat-label>
            <input matInput type="number" min="0" step="0.01" formControlName="depositAmount" />
            <mat-error>{{ error('depositAmount') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Límite de kilometraje</mat-label>
            <input matInput type="number" min="1" step="1" formControlName="mileageLimitKm" placeholder="Sin límite" />
            <span matTextSuffix>km</span>
            <mat-error>{{ error('mileageLimitKm') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Tarifa por km extra (S/)</mat-label>
            <input matInput type="number" min="0" step="0.01" formControlName="extraKmRate" />
            <mat-error>{{ error('extraKmRate') }}</mat-error>
          </mat-form-field>
        </div>
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { Aprobar }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .summary { margin: 0 0 var(--fs-space-4); padding: var(--fs-space-3); border-radius: var(--fs-radius-sm);
      background: var(--fs-surface-muted); font-size: var(--fs-text-sm); line-height: 1.6; }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApproveDialog {
  private readonly contracts = inject(ContractService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<ApproveDialog, Contract>);
  protected readonly contract = inject<{ contract: Contract }>(MAT_DIALOG_DATA).contract;

  protected readonly frequencyLabels = BILLING_FREQUENCY_LABELS;
  protected readonly frequencies = Object.keys(BILLING_FREQUENCY_LABELS) as BillingFrequency[];
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).group({
    billingFrequency: [this.contract.billingFrequency as BillingFrequency],
    depositAmount: [this.contract.depositAmount as number | null, Validators.min(0)],
    mileageLimitKm: [this.contract.mileageLimitKm, Validators.min(1)],
    extraKmRate: [this.contract.extraKmRate, Validators.min(0)],
  });

  protected error(name: keyof typeof this.form.controls): string {
    const control = this.form.controls[name];
    return control.hasError('min') ? 'Ingresa un valor válido' : controlError(control);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    const value = this.form.getRawValue();
    this.contracts
      .approve(this.contract.id, {
        billingFrequency: value.billingFrequency,
        depositAmount: value.depositAmount ?? 0,
        mileageLimitKm: value.mileageLimitKm || null,
        extraKmRate: value.extraKmRate ?? null,
      })
      .subscribe({
        next: (contract) => {
          this.notifications.success(`Solicitud ${contract.contractNumber} aprobada`);
          this.dialogRef.close(contract);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          this.errorMessage.set(error.detail);
        },
      });
  }
}
