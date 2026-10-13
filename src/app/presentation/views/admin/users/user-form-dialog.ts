import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';

import { INTERNAL_ROLES, UserSummary } from '../../../../core/models/admin.models';
import { ApiError } from '../../../../core/models/api-error';
import { RoleCode } from '../../../../core/models/api.models';
import { ROLE_LABELS } from '../../../../core/navigation/navigation';
import { UserAdminService } from '../../../../core/services/user-admin.service';
import { applyServerErrors, controlError } from '../../../../shared/forms/form-errors';
import { FsValidators } from '../../../../shared/forms/validators';

export type UserFormDialogData = { mode: 'create' } | { mode: 'edit'; user: UserSummary };

/** Alta y edición de usuarios internos. El correo no se edita; la contraseña solo al crear. */
@Component({
  selector: 'fs-user-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ isCreate ? 'Nuevo usuario' : 'Editar usuario' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="fs-form-grid">
          <mat-form-field class="fs-full">
            <mat-label>Nombre completo</mat-label>
            <input matInput formControlName="fullName" autocomplete="off" />
            <mat-error>{{ error('fullName', 'El nombre') }}</mat-error>
          </mat-form-field>
          <mat-form-field class="fs-full">
            <mat-label>Correo electrónico</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="off" />
            @if (!isCreate) {
              <mat-hint>El correo es el usuario de acceso y no se puede cambiar</mat-hint>
            }
            <mat-error>{{ error('email', 'El correo') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Rol</mat-label>
            <mat-select formControlName="role">
              @for (code of roles; track code) {
                <mat-option [value]="code">{{ roleLabels[code] }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ error('role', 'El rol') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Teléfono (opcional)</mat-label>
            <input matInput type="tel" formControlName="phone" autocomplete="off" />
            <mat-error>{{ error('phone', 'El teléfono') }}</mat-error>
          </mat-form-field>
          @if (isCreate) {
            <mat-form-field class="fs-full">
              <mat-label>Contraseña inicial</mat-label>
              <input matInput type="password" formControlName="password" autocomplete="new-password" />
              <mat-hint>Compártela por un canal seguro; el usuario puede cambiarla luego</mat-hint>
              <mat-error>{{ error('password', 'La contraseña') }}</mat-error>
            </mat-form-field>
          }
        </div>
        @if (generalError()) {
          <p class="form-error" role="alert">{{ generalError() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) {
            <mat-spinner diameter="18" />
          } @else {
            {{ isCreate ? 'Crear usuario' : 'Guardar cambios' }}
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field { width: 100%; margin-bottom: var(--fs-space-2); }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormDialog {
  private readonly users = inject(UserAdminService);
  private readonly dialogRef = inject(MatDialogRef<UserFormDialog>);
  private readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);

  protected readonly isCreate = this.data.mode === 'create';
  protected readonly roles = INTERNAL_ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly saving = signal(false);
  protected readonly generalError = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    role: ['OPERADOR' as RoleCode, Validators.required],
    phone: ['', FsValidators.peruvianPhone()],
    password: ['', this.isCreate ? [Validators.required, FsValidators.password()] : []],
  });

  constructor() {
    if (this.data.mode === 'edit') {
      const { user } = this.data;
      this.form.patchValue({ fullName: user.fullName, email: user.email, role: user.role, phone: user.phone ?? '' });
      this.form.controls.email.disable();
    }
  }

  protected error(name: keyof typeof this.form.controls, label: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.generalError.set('');
    const value = this.form.getRawValue();
    const phone = value.phone.trim() || null;
    const request$: Observable<unknown> =
      this.data.mode === 'create'
        ? this.users.create({ fullName: value.fullName, email: value.email, role: value.role, phone, password: value.password })
        : this.users.update(this.data.user.id, { fullName: value.fullName, role: value.role, phone });

    request$.subscribe({
      next: () => this.dialogRef.close(true),
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'EMAIL_ALREADY_EXISTS') {
          this.form.controls.email.setErrors({ server: error.detail });
          return;
        }
        if (error.code === 'LAST_ADMIN' || error.code === 'INVALID_ROLE') {
          this.form.controls.role.setErrors({ server: error.detail });
          return;
        }
        this.generalError.set(applyServerErrors(this.form, error).join(' ') || (error.fieldErrors.length ? '' : error.detail));
      },
    });
  }
}
