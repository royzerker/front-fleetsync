import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, map, of, switchMap } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { ContractQuote } from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RentalCatalogService } from '../../../core/services/rental-catalog.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { toIsoDate } from '../../../shared/forms/dates';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** Mensaje claro para cada bloqueo de elegibilidad (PRD-06 HU-06-01). */
const BLOCKERS: Record<string, string> = {
  CLIENT_PROFILE_INCOMPLETE: 'Tu licencia de conducir debe estar vigente hasta el último día del alquiler.',
  CLIENT_DELINQUENT: 'Tienes facturas vencidas pendientes de pago. Regulariza tu deuda para solicitar un nuevo alquiler.',
  CLIENT_BLOCKED: 'Tu cuenta no puede solicitar alquileres en este momento. Comunícate con nuestra oficina.',
  VEHICLE_NOT_AVAILABLE: 'Este vehículo acaba de ser reservado por otra persona. Elige otro del catálogo.',
};

/** Solicitar alquiler (Fig. 10, PRD-06 HU-06-01): fechas, total estimado en vivo y envío. */
@Component({
  selector: 'fs-rental-request-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    PageHeader,
    PenCurrencyPipe,
    LimaDatePipe,
  ],
  templateUrl: './rental-request-page.html',
  styleUrl: './rental-request-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RentalRequestPage {
  private readonly catalog = inject(RentalCatalogService);
  private readonly contracts = inject(ContractService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly today = new Date();
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly blocker = signal('');
  protected readonly profileIncomplete = computed(() => this.auth.user()?.profileComplete === false);

  protected readonly vehicle = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.catalog.get(params),
  });
  protected readonly loadError = computed(() => {
    const error = this.vehicle.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly form = inject(FormBuilder).group({
    startDate: [null as Date | null, Validators.required],
    endDate: [null as Date | null, Validators.required],
    notes: [''],
  });

  protected readonly quote = toSignal(
    this.form.valueChanges.pipe(
      map(() => this.form.getRawValue()),
      debounceTime(250),
      switchMap((value) => {
        const start = toIsoDate(value.startDate);
        const end = toIsoDate(value.endDate);
        if (!start || !end || end < start) {
          return of(null);
        }
        return this.contracts.quote(this.id(), start, end).pipe(catchError(() => of(null)));
      }),
    ),
    { initialValue: null as ContractQuote | null },
  );

  protected submit(): void {
    const value = this.form.getRawValue();
    if (this.form.invalid || !this.quote()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.blocker.set('');
    this.contracts
      .request(this.id(), toIsoDate(value.startDate)!, toIsoDate(value.endDate)!, value.notes?.trim() || null)
      .subscribe({
        next: (contract) => {
          this.notifications.success(`Solicitud ${contract.contractNumber} enviada. Te avisaremos cuando sea aprobada.`);
          void this.router.navigate(['/portal/mis-autos']);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          if (BLOCKERS[error.code]) {
            this.blocker.set(BLOCKERS[error.code]);
          } else {
            this.errorMessage.set(error.detail);
          }
        },
      });
  }
}
