import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/auth/auth.service';
import { ApiError } from '../../../../core/models/api-error';
import { controlError } from '../../../../shared/forms/form-errors';
import { AuthCard } from '../auth-card';

/** Inicio de sesión (Fig. 7, PRD-01 HU-01-02). */
@Component({
  selector: 'fs-login',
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
  templateUrl: './login.html',
  styleUrl: '../auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** URL a la que volver después del login (la agrega el guard). */
  readonly returnUrl = input<string>();

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly showPassword = signal(false);
  protected readonly showForgotHelp = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected error(name: 'email' | 'password', label: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(this.safeReturnUrl()),
      error: (error: unknown) => {
        this.loading.set(false);
        const apiError = ApiError.from(error);
        this.errorMessage.set(apiError.status === 400 ? 'Revisa el correo y la contraseña.' : apiError.detail);
      },
    });
  }

  /** Solo rutas internas, y respetando el área del rol (portal vs personal). */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    const home = this.auth.homeRoute();
    if (!url || !url.startsWith('/') || url.startsWith('//')) {
      return home;
    }
    const isPortalUrl = url.startsWith('/portal');
    return isPortalUrl === this.auth.isClient() ? url : home;
  }
}
