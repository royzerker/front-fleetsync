import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { DocumentType } from '../../../core/models/api.models';
import { Client, ClientSaveRequest, DOCUMENT_TYPE_OPTIONS } from '../../../core/models/client.models';
import { ClientService } from '../../../core/services/client.service';
import { NotificationService } from '../../../core/services/notification.service';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';
import { FsValidators } from '../../../shared/forms/validators';

export interface ClientFormDialogData {
  /** Cliente a editar; sin él se registra uno nuevo (atención presencial). */
  client?: Client;
  /** Solo un ADMINISTRADOR cambia el documento de un cliente existente (HU-02-03). */
  canChangeDocument: boolean;
}

/**
 * Alta y edición de clientes (PRD-02 HU-02-02 y HU-02-03). Valida el documento
 * según su tipo mientras se escribe; el tipo de cliente se deriva del documento.
 * Cierra con el cliente guardado.
 */
@Component({
  selector: 'fs-client-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ editing ? 'Editar cliente' : 'Nuevo cliente' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <fieldset class="group">
          <legend>Identificación</legend>
          <div class="fs-form-grid">
            <mat-form-field>
              <mat-label>Tipo de documento</mat-label>
              <mat-select formControlName="documentType">
                @for (option of documentTypes; track option.value) {
                  <mat-option [value]="option.value">{{ option.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Número de documento</mat-label>
              <input matInput formControlName="documentNumber" autocomplete="off" (input)="upper('documentNumber')" />
              @if (editing && !data.canChangeDocument) {
                <mat-hint>Solo un administrador puede cambiar el documento</mat-hint>
              }
              <mat-error>{{ error('documentNumber', 'El número de documento') }}</mat-error>
            </mat-form-field>
            <mat-form-field class="fs-full">
              <mat-label>{{ isCompany() ? 'Razón social' : 'Nombre completo' }}</mat-label>
              <input matInput formControlName="fullName" maxlength="150" />
              <mat-error>{{ error('fullName', isCompany() ? 'La razón social' : 'El nombre') }}</mat-error>
            </mat-form-field>
          </div>
        </fieldset>

        <fieldset class="group">
          <legend>Contacto</legend>
          <div class="fs-form-grid">
            <mat-form-field>
              <mat-label>Correo electrónico</mat-label>
              <input matInput type="email" formControlName="email" maxlength="150" />
              @if (emailWarning()) {
                <mat-hint>No cambia el correo con el que el cliente inicia sesión</mat-hint>
              }
              <mat-error>{{ error('email', 'El correo') }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Celular</mat-label>
              <input matInput type="tel" formControlName="phone" placeholder="987 654 321" />
              <mat-error>{{ error('phone') }}</mat-error>
            </mat-form-field>
            <mat-form-field class="fs-full">
              <mat-label>Dirección</mat-label>
              <input matInput formControlName="address" maxlength="255" />
              <mat-error>{{ error('address') }}</mat-error>
            </mat-form-field>
          </div>
        </fieldset>

        <fieldset class="group">
          <legend>Licencia de conducir</legend>
          <div class="fs-form-grid">
            <mat-form-field>
              <mat-label>Número de licencia</mat-label>
              <input matInput formControlName="driverLicenseNumber" maxlength="20" (input)="upper('driverLicenseNumber')" />
              <mat-error>{{ error('driverLicenseNumber') }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Vencimiento</mat-label>
              <input matInput [matDatepicker]="expiry" formControlName="driverLicenseExpiry" />
              <mat-datepicker-toggle matIconSuffix [for]="expiry" />
              <mat-datepicker #expiry />
              <mat-error>{{ error('driverLicenseExpiry') }}</mat-error>
            </mat-form-field>
          </div>
        </fieldset>

        <mat-form-field class="notes">
          <mat-label>Notas internas</mat-label>
          <textarea matInput formControlName="notes" rows="3" maxlength="500"></textarea>
          <mat-hint align="end">{{ form.controls.notes.value.length }}/500</mat-hint>
        </mat-form-field>

        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) {
            <mat-spinner diameter="18" />
          } @else {
            {{ editing ? 'Guardar cambios' : 'Registrar cliente' }}
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .group { border: 0; margin: 0 0 var(--fs-space-2); padding: 0; min-width: 0; }
    legend {
      margin-bottom: var(--fs-space-2); padding: 0;
      font-size: var(--fs-text-sm); font-weight: 600; color: var(--fs-text-muted);
    }
    .notes { width: 100%; }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientFormDialog {
  private readonly clients = inject(ClientService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<ClientFormDialog, Client>);
  protected readonly data = inject<ClientFormDialogData>(MAT_DIALOG_DATA);

  protected readonly editing = !!this.data.client;
  protected readonly documentTypes = DOCUMENT_TYPE_OPTIONS;
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    documentType: [this.data.client?.documentType ?? ('DNI' as DocumentType), Validators.required],
    documentNumber: [
      this.data.client?.documentNumber ?? '',
      [Validators.required, Validators.maxLength(20), FsValidators.documentNumber('documentType')],
    ],
    fullName: [this.data.client?.fullName ?? '', [Validators.required, Validators.maxLength(150)]],
    email: [this.data.client?.email ?? '', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phone: [this.data.client?.phone ?? '', FsValidators.peruvianPhone()],
    address: [this.data.client?.address ?? '', Validators.maxLength(255)],
    driverLicenseNumber: [this.data.client?.driverLicenseNumber ?? '', Validators.maxLength(20)],
    driverLicenseExpiry: [fromIsoDate(this.data.client?.driverLicenseExpiry)],
    notes: [this.data.client?.notes ?? '', Validators.maxLength(500)],
  });

  private readonly documentType = toSignal(this.form.controls.documentType.valueChanges, {
    initialValue: this.form.controls.documentType.value,
  });
  private readonly email = toSignal(this.form.controls.email.valueChanges, { initialValue: this.form.controls.email.value });

  protected readonly isCompany = computed(() => this.documentType() === 'RUC');
  protected readonly emailWarning = computed(
    () => !!this.data.client?.hasAccount && this.email().trim().toLowerCase() !== this.data.client.email,
  );

  constructor() {
    if (this.editing && !this.data.canChangeDocument) {
      this.form.controls.documentType.disable();
      this.form.controls.documentNumber.disable();
    }
    this.form.controls.documentType.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.documentNumber.updateValueAndValidity());
  }

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    return controlError(this.form.controls[name], label);
  }

  /** Documento y licencia en mayúsculas mientras se escribe (el backend también normaliza). */
  protected upper(name: 'documentNumber' | 'driverLicenseNumber'): void {
    const control = this.form.controls[name];
    const upper = control.value.toUpperCase();
    if (upper !== control.value) {
      control.setValue(upper, { emitEvent: false });
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: ClientSaveRequest = {
      documentType: value.documentType,
      documentNumber: value.documentNumber.trim(),
      fullName: value.fullName.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || null,
      address: value.address.trim() || null,
      driverLicenseNumber: value.driverLicenseNumber.trim() || null,
      driverLicenseExpiry: toIsoDate(value.driverLicenseExpiry),
      notes: value.notes.trim() || null,
    };
    this.saving.set(true);
    this.errorMessage.set('');
    const save$ = this.data.client ? this.clients.update(this.data.client.id, request) : this.clients.create(request);
    save$.subscribe({
      next: (client) => {
        this.notifications.success(this.editing ? 'Cambios guardados' : `${client.fullName} quedó registrado`);
        this.dialogRef.close(client);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        const unmatched = applyServerErrors(this.form, error);
        if (error.code === 'DOCUMENT_ALREADY_EXISTS') {
          this.form.controls.documentNumber.setErrors({ server: error.detail });
        } else if (error.code === 'EMAIL_ALREADY_EXISTS') {
          this.form.controls.email.setErrors({ server: error.detail });
        } else if (!error.fieldErrors.length || unmatched.length) {
          this.errorMessage.set(unmatched[0] ?? error.detail);
        }
      },
    });
  }
}
