import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { ClientProfile, DOCUMENT_TYPE_OPTIONS } from '../../../core/models/client.models';
import { ClientService } from '../../../core/services/client.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';
import { FsValidators } from '../../../shared/forms/validators';

/**
 * "Mi perfil" del cliente (PRD-02 HU-02-06): contacto y licencia editables;
 * nombre y documento de solo lectura. La licencia vigente habilita "Alquilar".
 */
@Component({
  selector: 'fs-profile-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    PageHeader,
    StatusBadge,
  ],
  template: `
    <fs-page-header title="Mi perfil" subtitle="Tus datos de contacto y licencia de conducir" />

    @if (profile.isLoading() && !profile.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando perfil" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }

    @if (profile.hasValue()) {
      @let p = current() ?? profile.value();
      @if (!p.profileComplete) {
        <div class="notice" role="status">
          <mat-icon aria-hidden="true">badge</mat-icon>
          <div>
            <strong>{{ p.driverLicenseExpiry ? 'Tu licencia está vencida' : 'Falta tu licencia de conducir' }}</strong>
            <p>Registra una licencia vigente para poder solicitar alquileres. Debe estar vigente hasta el último día del alquiler.</p>
          </div>
        </div>
      } @else if (justCompleted()) {
        <div class="notice success" role="status">
          <mat-icon aria-hidden="true">check_circle</mat-icon>
          <div>
            <strong>Perfil completo</strong>
            <p>Ya puedes solicitar alquileres desde el catálogo.</p>
          </div>
          <a mat-flat-button routerLink="/portal/catalogo">Ver vehículos</a>
        </div>
      }

      <div class="layout">
        <section class="fs-card identity" aria-label="Datos de identidad">
          <span class="avatar" aria-hidden="true">
            <mat-icon>{{ p.clientType === 'EMPRESA' ? 'domain' : 'person' }}</mat-icon>
          </span>
          <h2>{{ p.fullName }}</h2>
          <dl>
            <dt>Documento</dt><dd class="fs-numeric">{{ documentLabel(p) }} {{ p.documentNumber }}</dd>
            <dt>Correo</dt><dd>{{ p.email }}</dd>
            <dt>Licencia</dt>
            <dd>
              <fs-status-badge
                status="LICENSE"
                [tone]="p.profileComplete ? 'success' : 'warning'"
                [label]="p.profileComplete ? 'Vigente' : 'Pendiente'"
              />
            </dd>
          </dl>
          <p class="readonly-hint">Para corregir tu nombre, documento o correo comunícate con nuestra oficina.</p>
        </section>

        <form class="fs-card form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <fieldset>
            <legend>Contacto</legend>
            <div class="fs-form-grid">
              <mat-form-field>
                <mat-label>Celular</mat-label>
                <input matInput type="tel" formControlName="phone" autocomplete="tel" placeholder="987 654 321" />
                <mat-error>{{ error('phone') }}</mat-error>
              </mat-form-field>
              <mat-form-field class="fs-full">
                <mat-label>Dirección</mat-label>
                <input matInput formControlName="address" autocomplete="street-address" maxlength="255" />
                <mat-error>{{ error('address') }}</mat-error>
              </mat-form-field>
            </div>
          </fieldset>

          <fieldset>
            <legend>Licencia de conducir</legend>
            <div class="fs-form-grid">
              <mat-form-field>
                <mat-label>Número de licencia</mat-label>
                <input matInput formControlName="driverLicenseNumber" maxlength="20" (input)="upperLicense()" />
                <mat-error>{{ error('driverLicenseNumber', 'El número de licencia') }}</mat-error>
              </mat-form-field>
              <mat-form-field>
                <mat-label>Fecha de vencimiento</mat-label>
                <input matInput [matDatepicker]="expiry" formControlName="driverLicenseExpiry" />
                <mat-datepicker-toggle matIconSuffix [for]="expiry" />
                <mat-datepicker #expiry />
                <mat-error>{{ error('driverLicenseExpiry', 'La fecha de vencimiento') }}</mat-error>
              </mat-form-field>
            </div>
          </fieldset>

          @if (errorMessage()) {
            <p class="form-error" role="alert">{{ errorMessage() }}</p>
          }
          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="saving() || form.pristine">
              @if (saving()) {
                <mat-spinner diameter="18" />
              } @else {
                Guardar cambios
              }
            </button>
          </div>
        </form>
      </div>
    }
  `,
  styles: `
    .error { color: var(--fs-danger); }
    .notice {
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--fs-space-3);
      margin-bottom: var(--fs-space-5); padding: var(--fs-space-4);
      border-radius: var(--fs-radius-md); background: var(--fs-warning-soft);
    }
    .notice > mat-icon { color: var(--fs-warning); }
    .notice.success { background: var(--fs-success-soft); }
    .notice.success > mat-icon { color: var(--fs-success); }
    .notice div { flex: 1 1 260px; }
    .notice p { margin: 2px 0 0; color: var(--fs-text); font-size: var(--fs-text-sm); }
    .layout { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: var(--fs-space-4); align-items: start; }
    .identity { padding: var(--fs-space-5); }
    .identity h2 { margin: var(--fs-space-3) 0 var(--fs-space-4); font-size: var(--fs-text-lg); }
    .avatar {
      display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%;
      background: var(--fs-surface-muted); border: 1px solid var(--fs-border); color: var(--fs-text-subtle);
    }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: var(--fs-space-2) var(--fs-space-4); margin: 0; font-size: var(--fs-text-sm); }
    dt { color: var(--fs-text-muted); }
    dd { margin: 0; overflow-wrap: anywhere; }
    .readonly-hint { margin: var(--fs-space-4) 0 0; color: var(--fs-text-muted); font-size: var(--fs-text-xs); }
    .form { padding: var(--fs-space-5); }
    fieldset { border: 0; margin: 0 0 var(--fs-space-2); padding: 0; min-width: 0; }
    legend { margin-bottom: var(--fs-space-2); padding: 0; font-size: var(--fs-text-sm); font-weight: 600; color: var(--fs-text-muted); }
    .form-error { margin: 0 0 var(--fs-space-3); color: var(--fs-danger); font-size: var(--fs-text-sm); }
    .actions { display: flex; justify-content: flex-end; }
    @media (max-width: 839.98px) {
      .layout { grid-template-columns: 1fr; }
    }
    @media (max-width: 599.98px) {
      .identity, .form { padding: var(--fs-space-4); }
      .actions button { width: 100%; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  private readonly clients = inject(ClientService);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  protected readonly profile = rxResource({ stream: () => this.clients.myProfile() });
  /** Perfil devuelto al guardar (evita recargar). */
  protected readonly current = signal<ClientProfile | null>(null);
  protected readonly justCompleted = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly loadError = computed(() => {
    const error = this.profile.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    phone: ['', FsValidators.peruvianPhone()],
    address: ['', Validators.maxLength(255)],
    driverLicenseNumber: ['', Validators.maxLength(20)],
    driverLicenseExpiry: [null as Date | null],
  });

  constructor() {
    effect(() => {
      if (this.profile.hasValue()) {
        this.fill(this.profile.value());
      }
    });
  }

  protected documentLabel(profile: ClientProfile): string {
    return DOCUMENT_TYPE_OPTIONS.find((option) => option.value === profile.documentType)?.label ?? profile.documentType;
  }

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    return controlError(this.form.controls[name], label);
  }

  protected upperLicense(): void {
    const control = this.form.controls.driverLicenseNumber;
    const upper = control.value.toUpperCase();
    if (upper !== control.value) {
      control.setValue(upper, { emitEvent: false });
    }
  }

  protected submit(): void {
    const value = this.form.getRawValue();
    // Número y vencimiento van juntos: uno sin el otro no habilita alquilar.
    if (!!value.driverLicenseNumber.trim() !== !!value.driverLicenseExpiry) {
      const missing = value.driverLicenseExpiry ? 'driverLicenseNumber' : 'driverLicenseExpiry';
      this.form.controls[missing].setErrors({ required: true });
      this.form.controls[missing].markAsTouched();
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const wasComplete = (this.current() ?? this.profile.value())?.profileComplete ?? false;
    this.saving.set(true);
    this.errorMessage.set('');
    this.clients
      .updateMyProfile({
        phone: value.phone.trim() || null,
        address: value.address.trim() || null,
        driverLicenseNumber: value.driverLicenseNumber.trim() || null,
        driverLicenseExpiry: toIsoDate(value.driverLicenseExpiry),
      })
      .subscribe({
        next: (profile) => {
          this.saving.set(false);
          this.current.set(profile);
          this.justCompleted.set(!wasComplete && profile.profileComplete);
          this.fill(profile);
          this.notifications.success('Perfil actualizado');
          // El portal usa profileComplete de la sesión para habilitar "Alquilar".
          this.auth.reloadCurrentUser().subscribe({ error: () => undefined });
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          const unmatched = applyServerErrors(this.form, error);
          if (!error.fieldErrors.length || unmatched.length) {
            this.errorMessage.set(unmatched[0] ?? error.detail);
          }
        },
      });
  }

  private fill(profile: ClientProfile): void {
    this.form.reset({
      phone: profile.phone ?? '',
      address: profile.address ?? '',
      driverLicenseNumber: profile.driverLicenseNumber ?? '',
      driverLicenseExpiry: fromIsoDate(profile.driverLicenseExpiry),
    });
  }
}
