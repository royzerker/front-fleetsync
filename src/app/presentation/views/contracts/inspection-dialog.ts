import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { catchError, debounceTime, filter, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { Contract, ReturnPreview, ReturnRequest } from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { toIsoDate } from '../../../shared/forms/dates';
import { controlError } from '../../../shared/forms/form-errors';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

export type InspectionMode = 'deliver' | 'return' | 'terminate';

export interface InspectionDialogData {
  contract: Contract;
  mode: InspectionMode;
  /** Kilometraje de referencia (vehículo al entregar, acta de entrega al devolver). */
  baseMileage: number;
}

const TITLES: Record<InspectionMode, string> = {
  deliver: 'Acta de entrega',
  return: 'Acta de devolución',
  terminate: 'Terminación anticipada',
};

/**
 * Actas de entrega y devolución (PRD-06 HU-06-04 a 06-06). En la devolución
 * muestra los cargos calculados por el backend antes de confirmar.
 */
@Component({
  selector: 'fs-inspection-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatCheckboxModule,
    MatDatepickerModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, PenCurrencyPipe],
  template: `
    <h2 mat-dialog-title>{{ title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="context">
          <strong>{{ contract.contractNumber }}</strong> · {{ contract.vehicleName }} {{ contract.plate }} · {{ contract.clientName }}
        </p>

        @if (data.mode === 'terminate') {
          <mat-form-field class="full">
            <mat-label>Motivo de la terminación</mat-label>
            <input matInput formControlName="reason" maxlength="255" />
            <mat-error>{{ error('reason', 'El motivo') }}</mat-error>
          </mat-form-field>
        }

        <div class="fs-form-grid">
          <mat-form-field>
            <mat-label>Kilometraje</mat-label>
            <input matInput type="number" min="0" step="1" formControlName="mileageKm" />
            <span matTextSuffix>km</span>
            <mat-hint>{{ data.mode === 'deliver' ? 'Registrado' : 'Al entregar' }}: {{ data.baseMileage }} km</mat-hint>
            <mat-error>{{ mileageError() }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Combustible</mat-label>
            <input matInput type="number" min="0" max="100" step="5" formControlName="fuelLevelPct" />
            <span matTextSuffix>%</span>
            <mat-error>Entre 0 y 100 %</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Estado exterior</mat-label>
            <input matInput formControlName="exteriorCondition" maxlength="500" placeholder="Ej. Sin observaciones" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Estado interior</mat-label>
            <input matInput formControlName="interiorCondition" maxlength="500" placeholder="Ej. Limpio" />
          </mat-form-field>
        </div>

        <mat-checkbox formControlName="damagesFound">
          {{ data.mode === 'deliver' ? 'Tiene daños preexistentes' : 'Se encontraron daños nuevos' }}
        </mat-checkbox>
        @if (form.controls.damagesFound.value) {
          <mat-form-field class="full">
            <mat-label>Descripción de los daños</mat-label>
            <textarea matInput rows="2" formControlName="damagesDescription" maxlength="500"></textarea>
          </mat-form-field>
        }

        @if (data.mode !== 'deliver') {
          <div class="fs-form-grid charges-form">
            <mat-form-field>
              <mat-label>Cargo por combustible (S/)</mat-label>
              <input matInput type="number" min="0" step="0.01" formControlName="fuelCharge" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Cargo por daños (S/)</mat-label>
              <input matInput type="number" min="0" step="0.01" formControlName="damageCharge" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Fecha de devolución</mat-label>
              <input matInput [matDatepicker]="returnDate" formControlName="actualReturnDate" [max]="today" />
              <mat-datepicker-toggle matIconSuffix [for]="returnDate" />
              <mat-datepicker #returnDate />
              <mat-hint>Vacío = hoy</mat-hint>
            </mat-form-field>
          </div>
          <mat-checkbox formControlName="sendToMaintenance">Enviar el vehículo a mantenimiento (requiere revisión)</mat-checkbox>

          <section class="preview" aria-live="polite">
            <h3>Cargos de cierre</h3>
            @if (preview(); as p) {
              <p class="meta fs-numeric">
                {{ p.kmDriven }} km recorridos{{ p.mileageLimitKm ? ' de ' + p.mileageLimitKm + ' km permitidos' : '' }}
                @if (p.lateDays > 0) { · {{ p.lateDays }} {{ p.lateDays === 1 ? 'día' : 'días' }} de retraso }
              </p>
              @if (p.charges.length) {
                <ul>
                  @for (charge of p.charges; track $index) {
                    <li><span>{{ charge.description }}</span><span class="fs-numeric">{{ charge.amount | penCurrency }}</span></li>
                  }
                </ul>
                <p class="total"><span>Factura de cierre</span><span class="fs-numeric">{{ p.totalCharges | penCurrency }}</span></p>
              } @else {
                <p class="none">Sin cargos adicionales: no se emitirá factura de cierre.</p>
              }
            } @else {
              <p class="none">{{ previewError() || 'Ingresa el kilometraje para calcular los cargos.' }}</p>
            }
          </section>
        }

        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) { <mat-spinner diameter="18" /> } @else { {{ submitLabel }} }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .context { margin: 0 0 var(--fs-space-4); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .full { width: 100%; }
    mat-checkbox { display: block; margin: 0 0 var(--fs-space-3) -8px; }
    .charges-form { margin-top: var(--fs-space-2); }
    .preview { margin-top: var(--fs-space-3); padding: var(--fs-space-3) var(--fs-space-4); border: 1px solid var(--fs-border);
      border-radius: var(--fs-radius-sm); background: var(--fs-surface-muted); }
    .preview h3 { margin: 0 0 var(--fs-space-2); font-size: var(--fs-text-sm); }
    .preview ul { margin: 0; padding: 0; list-style: none; font-size: var(--fs-text-sm); }
    .preview li, .total { display: flex; justify-content: space-between; gap: var(--fs-space-3); padding: 4px 0; }
    .total { margin: var(--fs-space-2) 0 0; padding-top: var(--fs-space-2); border-top: 1px solid var(--fs-border); font-weight: 600; }
    .meta, .none { margin: 0 0 var(--fs-space-2); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .form-error { margin: var(--fs-space-3) 0 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InspectionDialog {
  private readonly contracts = inject(ContractService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<InspectionDialog, Contract>);
  protected readonly data = inject<InspectionDialogData>(MAT_DIALOG_DATA);
  protected readonly contract = this.data.contract;

  protected readonly title = TITLES[this.data.mode];
  protected readonly submitLabel = this.data.mode === 'deliver' ? 'Registrar entrega'
    : this.data.mode === 'return' ? 'Registrar devolución' : 'Terminar contrato';
  protected readonly today = new Date();
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly previewError = signal('');

  protected readonly form = inject(FormBuilder).group({
    reason: ['', this.data.mode === 'terminate' ? [Validators.required, Validators.maxLength(255)] : []],
    mileageKm: [this.data.baseMileage as number | null, [Validators.required, Validators.min(this.data.baseMileage)]],
    fuelLevelPct: [100 as number | null, [Validators.required, Validators.min(0), Validators.max(100)]],
    exteriorCondition: [''],
    interiorCondition: [''],
    damagesFound: [false],
    damagesDescription: [''],
    fuelCharge: [null as number | null, Validators.min(0)],
    damageCharge: [null as number | null, Validators.min(0)],
    actualReturnDate: [null as Date | null],
    sendToMaintenance: [false],
  });

  /** Vista previa de cargos (debounce) mientras se llena el acta de devolución. */
  protected readonly preview = toSignal(
    this.form.valueChanges.pipe(
      filter(() => this.data.mode !== 'deliver'),
      debounceTime(400),
      filter(() => this.form.controls.mileageKm.valid),
      switchMap(() =>
        this.contracts.previewReturn(this.contract.id, this.returnBody()).pipe(
          catchError((error: ApiError) => {
            this.previewError.set(error.detail);
            return of(null);
          }),
        ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: null as ReturnPreview | null },
  );


  constructor() {
    if (this.data.mode !== 'deliver') {
      // Dispara la primera vista previa con los valores iniciales.
      queueMicrotask(() => this.form.updateValueAndValidity());
    }
  }

  protected mileageError(): string {
    const control = this.form.controls.mileageKm;
    if (control.hasError('min')) {
      return `No puede ser menor a ${this.data.baseMileage} km`;
    }
    return controlError(control, 'El kilometraje');
  }

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    const body = this.returnBody();
    const request$ =
      this.data.mode === 'deliver'
        ? this.contracts.deliver(this.contract.id, body)
        : this.data.mode === 'return'
          ? this.contracts.returnVehicle(this.contract.id, body)
          : this.contracts.cancel(this.contract.id, this.form.controls.reason.value!.trim(), body);
    request$.subscribe({
      next: (contract) => {
        const messages: Record<InspectionMode, string> = {
          deliver: `Vehículo ${contract.plate} entregado. Se emitió la primera factura.`,
          return: `Vehículo ${contract.plate} recibido. Contrato completado.`,
          terminate: `Contrato ${contract.contractNumber} terminado.`,
        };
        this.notifications.success(messages[this.data.mode]);
        this.dialogRef.close(contract);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.errorMessage.set(error.detail);
      },
    });
  }

  private returnBody(): ReturnRequest {
    const v = this.form.getRawValue();
    return {
      mileageKm: Number(v.mileageKm),
      fuelLevelPct: Number(v.fuelLevelPct),
      exteriorCondition: v.exteriorCondition?.trim() || null,
      interiorCondition: v.interiorCondition?.trim() || null,
      damagesFound: !!v.damagesFound,
      damagesDescription: v.damagesFound ? v.damagesDescription?.trim() || null : null,
      fuelCharge: v.fuelCharge ?? null,
      damageCharge: v.damageCharge ?? null,
      actualReturnDate: toIsoDate(v.actualReturnDate),
      sendToMaintenance: !!v.sendToMaintenance,
    };
  }
}
