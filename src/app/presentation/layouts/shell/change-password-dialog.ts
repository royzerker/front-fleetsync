import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { NotificationService } from '../../../core/services/notification.service';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';
import { FsValidators } from '../../../shared/forms/validators';

/** Cambio de la propia contraseña (PRD-01 HU-01-06). Cierra las demás sesiones. */
@Component({
  selector: 'fs-change-password-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>Cambiar contraseña</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="hint">Al cambiarla se cerrarán tus sesiones en otros dispositivos.</p>
        <mat-form-field>
          <mat-label>Contraseña actual</mat-label>
          <input matInput type="password" formControlName="currentPassword" autocomplete="current-password" />
          <mat-error>{{ error('currentPassword', 'La contraseña actual') }}</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Nueva contraseña</mat-label>
          <input matInput type="password" formControlName="newPassword" autocomplete="new-password" />
          <mat-hint>Mínimo 8 caracteres, con letras y números</mat-hint>
          <mat-error>{{ error('newPassword', 'La nueva contraseña') }}</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Confirmar nueva contraseña</mat-label>
          <input matInput type="password" formControlName="confirmation" autocomplete="new-password" />
          <mat-error>{{ error('confirmation', 'La confirmación') }}</mat-error>
        </mat-form-field>
        @if (form.hasError('mismatch') && form.controls.confirmation.touched) {
          <p class="form-error" role="alert">Las contraseñas no coinciden</p>
        }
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
            Guardar
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field { width: 100%; margin-bottom: var(--fs-space-2); }
    .hint { margin: 0 0 var(--fs-space-4); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .form-error { color: var(--fs-danger); font-size: var(--fs-text-sm); margin: 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordDialog {
  private readonly auth = inject(AuthService);
  private readonly dialogRef = inject(MatDialogRef<ChangePasswordDialog>);
  private readonly notifications = inject(NotificationService);

  protected readonly saving = signal(false);
  protected readonly generalError = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, FsValidators.password()]],
      confirmation: ['', Validators.required],
    },
    { validators: FsValidators.matchFields('newPassword', 'confirmation') },
  );

  protected error(name: string, label: string): string {
    return controlError(this.form.get(name), label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.generalError.set('');
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.notifications.success('Contraseña actualizada');
        this.dialogRef.close(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const apiError = ApiError.from(error);
        if (apiError.code === 'INVALID_CURRENT_PASSWORD') {
          this.form.controls.currentPassword.setErrors({ server: apiError.detail });
        } else if (apiError.code === 'PASSWORD_UNCHANGED') {
          this.form.controls.newPassword.setErrors({ server: apiError.detail });
        } else {
          this.generalError.set(applyServerErrors(this.form, apiError).join(' ') || apiError.detail);
        }
      },
    });
  }
}
