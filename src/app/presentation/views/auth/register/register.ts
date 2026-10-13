import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/auth/auth.service';
import { ApiError } from '../../../../core/models/api-error';
import { DocumentType } from '../../../../core/models/api.models';
import { applyServerErrors, controlError } from '../../../../shared/forms/form-errors';
import { FsValidators } from '../../../../shared/forms/validators';
import { AuthCard } from '../auth-card';

/** Registro de clientes (Fig. 8 + tipo y número de documento, D-06; PRD-01 HU-01-01). */
@Component({
  selector: 'fs-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    AuthCard,
  ],
  templateUrl: './register.html',
  styleUrl: '../auth-form.scss',
  host: { style: '--auth-card-width: 520px' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly documentTypes: { value: DocumentType; label: string }[] = [
    { value: 'DNI', label: 'DNI' },
    { value: 'RUC', label: 'RUC' },
    { value: 'CE', label: 'Carné de extranjería' },
    { value: 'PASAPORTE', label: 'Pasaporte' },
  ];

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(150)]],
      documentType: ['DNI' as DocumentType, Validators.required],
      documentNumber: ['', [Validators.required, FsValidators.documentNumber('documentType')]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      phone: ['', FsValidators.peruvianPhone()],
      password: ['', [Validators.required, FsValidators.password()]],
      passwordConfirmation: ['', Validators.required],
    },
    { validators: FsValidators.matchFields('password', 'passwordConfirmation') },
  );

  constructor() {
    // Al cambiar el tipo de documento se revalida el número.
    this.form.controls.documentType.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.documentNumber.updateValueAndValidity());
  }

  protected error(name: keyof typeof this.form.controls, label: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected get documentLabel(): string {
    return this.form.controls.documentType.value === 'RUC' ? 'Razón social' : 'Nombre completo';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    const value = this.form.getRawValue();
    this.auth.register({ ...value, phone: value.phone.trim() || null }).subscribe({
      next: () => void this.router.navigateByUrl('/portal'),
      error: (error: unknown) => {
        this.loading.set(false);
        const apiError = ApiError.from(error);
        const unmatched = applyServerErrors(this.form, apiError);
        if (apiError.code === 'EMAIL_ALREADY_EXISTS') {
          this.form.controls.email.setErrors({ server: apiError.detail });
        } else if (apiError.code === 'DOCUMENT_ALREADY_EXISTS') {
          this.form.controls.documentNumber.setErrors({ server: apiError.detail });
        } else if (apiError.fieldErrors.length === 0 || unmatched.length > 0) {
          this.errorMessage.set(unmatched.join(' ') || apiError.detail);
        }
      },
    });
  }
}
