import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { ClientSummary } from '../../../core/models/client.models';
import { BILLING_FREQUENCY_LABELS, BillingFrequency, ContractQuote } from '../../../core/models/contract.models';
import { VehicleSummary } from '../../../core/models/fleet.models';
import { ClientService } from '../../../core/services/client.service';
import { ContractService } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { toIsoDate } from '../../../shared/forms/dates';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/**
 * Nuevo contrato del personal (PRD-06 HU-06-02): cliente → vehículo → fechas y
 * condiciones → resumen. Queda PENDIENTE y aprobado, listo para entregar.
 */
@Component({
  selector: 'fs-contract-wizard-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatStepperModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    PageHeader,
    StatusBadge,
    PenCurrencyPipe,
    LimaDatePipe,
  ],
  templateUrl: './contract-wizard-page.html',
  styleUrl: './contract-wizard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractWizardPage {
  private readonly clients = inject(ClientService);
  private readonly vehicles = inject(VehicleService);
  private readonly contracts = inject(ContractService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly frequencyLabels = BILLING_FREQUENCY_LABELS;
  protected readonly frequencies = Object.keys(BILLING_FREQUENCY_LABELS) as BillingFrequency[];
  protected readonly today = new Date();

  // ------------------------------------------------------------------ paso 1: cliente
  protected readonly clientSearch = signal('');
  protected readonly client = signal<ClientSummary | null>(null);
  private readonly clientTerm = toSignal(toObservable(this.clientSearch).pipe(debounceTime(300), distinctUntilChanged()), {
    initialValue: '',
  });
  protected readonly clientResults = rxResource({
    params: () => ({ q: this.clientTerm().trim() }),
    stream: ({ params }) => this.clients.list({ q: params.q || null, status: 'ACTIVO', page: 0, size: 8, sort: 'fullName,asc' }),
  });

  // ------------------------------------------------------------------ paso 2: vehículo
  protected readonly vehicleSearch = signal('');
  protected readonly vehicle = signal<VehicleSummary | null>(null);
  private readonly vehicleTerm = toSignal(toObservable(this.vehicleSearch).pipe(debounceTime(300), distinctUntilChanged()), {
    initialValue: '',
  });
  protected readonly vehicleResults = rxResource({
    params: () => ({ q: this.vehicleTerm().trim() }),
    stream: ({ params }) =>
      this.vehicles.list({ q: params.q || null, status: 'DISPONIBLE', active: true, page: 0, size: 12, sort: 'plate,asc' }),
  });

  // ------------------------------------------------------------------ paso 3: fechas y condiciones
  protected readonly terms = inject(FormBuilder).group({
    startDate: [new Date() as Date | null, Validators.required],
    endDate: [null as Date | null, Validators.required],
    billingFrequency: [null as BillingFrequency | null],
    depositAmount: [0 as number | null, Validators.min(0)],
    mileageLimitKm: [null as number | null, Validators.min(1)],
    extraKmRate: [null as number | null, Validators.min(0)],
    notes: [''],
  });

  /** Cotización en vivo (sin efectos en el backend). */
  protected readonly quote = toSignal(
    this.terms.valueChanges.pipe(
      map(() => this.terms.getRawValue()),
      debounceTime(300),
      switchMap((value) => {
        const vehicle = this.vehicle();
        const start = toIsoDate(value.startDate);
        const end = toIsoDate(value.endDate);
        if (!vehicle || !start || !end) {
          return of(null);
        }
        return this.contracts.quote(vehicle.id, start, end).pipe(
          catchError((error: ApiError) => {
            this.quoteError.set(error.detail);
            return of(null);
          }),
        );
      }),
    ),
    { initialValue: null as ContractQuote | null },
  );
  protected readonly quoteError = signal('');
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly frequency = computed(() => this.terms.controls.billingFrequency.value ?? this.quote()?.billingFrequency ?? 'UNICA');

  protected selectClient(client: ClientSummary): void {
    this.client.set(client);
  }

  protected selectVehicle(vehicle: VehicleSummary): void {
    this.vehicle.set(vehicle);
    this.quoteError.set('');
    this.terms.updateValueAndValidity();
  }

  protected create(): void {
    const client = this.client();
    const vehicle = this.vehicle();
    const value = this.terms.getRawValue();
    if (!client || !vehicle || this.terms.invalid) {
      this.terms.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.contracts
      .create({
        clientId: client.id,
        vehicleId: vehicle.id,
        startDate: toIsoDate(value.startDate)!,
        endDate: toIsoDate(value.endDate)!,
        conditions: {
          billingFrequency: value.billingFrequency,
          depositAmount: value.depositAmount ?? 0,
          mileageLimitKm: value.mileageLimitKm || null,
          extraKmRate: value.extraKmRate ?? null,
        },
        notes: value.notes?.trim() || null,
      })
      .subscribe({
        next: (contract) => {
          this.notifications.success(`Contrato ${contract.contractNumber} creado. Ya puedes entregar el vehículo.`);
          void this.router.navigate(['/contratos', contract.id]);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          this.errorMessage.set(error.detail);
        },
      });
  }
}
