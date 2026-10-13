import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/auth/auth.service';
import { ApiError } from '../../../../core/models/api-error';
import { applyServerErrors, controlError } from '../../../../shared/forms/form-errors';
import { FsValidators } from '../../../../shared/forms/validators';
import { AuthCard } from '../auth-card';

/** Restablecer contraseña con el enlace que genera el administrador (PRD-01 HU-01-08). */
@Component({
  selector: 'fs-reset-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    AuthCard,
  ],
  template: `
    <fs-auth-card title="Restablecer contraseña" subtitle="Define una nueva contraseña para tu cuenta">
      @if (!token()) {
        <div class="alert alert--error" role="alert">
          <mat-icon aria-hidden="true">link_off</mat-icon>
          <span>El enlace no es válido. Solicita uno nuevo al administrador.</span>
        </div>
      } @else if (done()) {
        <div class="alert alert--success" role="status">
          <mat-icon aria-hidden="true">check_circle</mat-icon>
          <span>Tu contraseña se actualizó. Ya puedes iniciar sesión.</span>
        </div>
        <a mat-flat-button class="submit" routerLink="/login">Ir a iniciar sesión</a>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (errorMessage()) {
            <div class="alert alert--error" role="alert">
              <mat-icon aria-hidden="true">error</mat-icon>
              <span>{{ errorMessage() }}</span>
            </div>
          }
          <mat-form-field>
            <mat-label>Nueva contraseña</mat-label>
            <input matInput type="password" formControlName="newPassword" autocomplete="new-password" />
            <mat-hint>Mínimo 8 caracteres, con letras y números</mat-hint>
            <mat-error>{{ error('newPassword', 'La contraseña') }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Confirmar contraseña</mat-label>
            <input matInput type="password" formControlName="confirmation" autocomplete="new-password" />
            <mat-error>{{ error('confirmation', 'La confirmación') }}</mat-error>
          </mat-form-field>
          @if (form.hasError('mismatch') && form.controls.confirmation.touched) {
            <p class="alert alert--error" role="alert">Las contraseñas no coinciden</p>
          }
          <button mat-flat-button class="submit" type="submit" [disabled]="loading()">
            @if (loading()) {
              <mat-spinner diameter="20" aria-label="Guardando" />
            } @else {
              Guardar contraseña
            }
          </button>
        </form>
      }
      <div class="links"><a routerLink="/login">Volver a iniciar sesión</a></div>
    </fs-auth-card>
  `,
  styleUrl: '../auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  private readonly auth = inject(AuthService);

  /** Viene del enlace `/reset-password?token=...`. */
  readonly token = input<string>();

  protected readonly loading = signal(false);
  protected readonly done = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      newPassword: ['', [Validators.required, FsValidators.password()]],
      confirmation: ['', Validators.required],
    },
    { validators: FsValidators.matchFields('newPassword', 'confirmation') },
  );

  protected error(name: 'newPassword' | 'confirmation', label: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    const token = this.token();
    if (!token || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.auth.resetPassword({ token, newPassword: this.form.getRawValue().newPassword }).subscribe({
      next: () => this.done.set(true),
      error: (error: unknown) => {
        this.loading.set(false);
        const apiError = ApiError.from(error);
        this.errorMessage.set(applyServerErrors(this.form, apiError).join(' ') || apiError.detail);
      },
    });
  }
}
