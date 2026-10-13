import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import {
  FUEL_LABELS,
  FuelType,
  MANUAL_STATUSES,
  PLATE_PATTERN,
  TRANSMISSION_LABELS,
  Transmission,
  VEHICLE_STATUS_LABELS,
  VIN_PATTERN,
  Vehicle,
  VehicleData,
  VehicleStatus,
} from '../../../core/models/fleet.models';
import { FleetCatalogService } from '../../../core/services/fleet-catalog.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { fromIsoDate, toIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';

/** Campo del formulario que corresponde a cada código de error del backend. */
const ERROR_FIELDS: Record<string, string> = {
  PLATE_ALREADY_EXISTS: 'plate',
  VIN_ALREADY_EXISTS: 'vin',
  GPS_DEVICE_ALREADY_ASSIGNED: 'gpsDeviceId',
  MILEAGE_DECREASE_NOT_ALLOWED: 'mileageKm',
  INVALID_MANUFACTURE_YEAR: 'manufactureYear',
  INVALID_INITIAL_STATUS: 'initialStatus',
};

/** Registro (Fig. 14) y edición (Fig. 15) de vehículos (PRD-03 HU-03-02 y HU-03-03). */
@Component({
  selector: 'fs-vehicle-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    PageHeader,
  ],
  templateUrl: './vehicle-form-page.html',
  styleUrl: './vehicle-form-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleFormPage implements OnInit {
  private readonly vehicles = inject(VehicleService);
  private readonly catalogs = inject(FleetCatalogService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  /** Id del vehículo en modo edición (parámetro de ruta). */
  readonly id = input<string>();

  protected readonly isEdit = computed(() => !!this.id());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly concurrentChange = signal(false);
  private version = 0;

  protected readonly brands = toSignal(this.catalogs.brands(), { initialValue: [] });
  protected readonly categories = toSignal(this.catalogs.categories(), { initialValue: [] });
  protected readonly fuelLabels = FUEL_LABELS;
  protected readonly fuels = Object.keys(FUEL_LABELS) as FuelType[];
  protected readonly transmissionLabels = TRANSMISSION_LABELS;
  protected readonly transmissions = Object.keys(TRANSMISSION_LABELS) as Transmission[];
  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
  protected readonly initialStatuses = MANUAL_STATUSES;
  protected readonly maxYear = new Date().getFullYear() + 1;

  protected readonly form = inject(FormBuilder).group({
    plate: ['', [Validators.required, Validators.pattern(PLATE_PATTERN)]],
    brandId: ['', Validators.required],
    modelId: ['', Validators.required],
    categoryId: ['', Validators.required],
    manufactureYear: [new Date().getFullYear() as number | null, [Validators.required, Validators.min(1990), Validators.max(this.maxYear)]],
    vin: ['', Validators.pattern(VIN_PATTERN)],
    color: ['', Validators.maxLength(30)],
    fuelType: ['GASOLINA' as FuelType, Validators.required],
    transmission: ['MANUAL' as Transmission, Validators.required],
    seats: [5 as number | null, [Validators.required, Validators.min(1), Validators.max(60)]],
    mileageKm: [0 as number | null, [Validators.required, Validators.min(0)]],
    dailyRate: [null as number | null, [Validators.required, Validators.min(0.01)]],
    initialStatus: ['DISPONIBLE' as VehicleStatus],
    gpsDeviceId: ['', Validators.maxLength(50)],
    insurancePolicy: ['', Validators.maxLength(50)],
    insuranceExpiry: [null as Date | null],
    soatExpiry: [null as Date | null],
    technicalReviewExpiry: [null as Date | null],
  });

  /** Modelos de la marca elegida. */
  protected readonly selectedBrandId = toSignal(this.form.controls.brandId.valueChanges, { initialValue: '' });
  protected readonly models = computed(
    () => this.brands().find((brand) => brand.id === this.selectedBrandId())?.models ?? [],
  );

  constructor() {
    // Placa y VIN siempre en mayúsculas mientras se escriben (el backend también normaliza).
    for (const control of [this.form.controls.plate, this.form.controls.vin]) {
      control.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
        if (value && value !== value.toUpperCase()) {
          control.setValue(value.toUpperCase(), { emitEvent: false });
        }
      });
    }
    this.form.controls.brandId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const modelId = this.form.controls.modelId.value;
      if (modelId && !this.models().some((model) => model.id === modelId)) {
        this.form.controls.modelId.setValue('');
      }
    });
  }

  ngOnInit(): void {
    const id = this.id();
    if (id) {
      this.loading.set(true);
      this.form.controls.plate.disable();
      this.vehicles.get(id).subscribe({
        next: (vehicle) => {
          this.patch(vehicle);
          this.loading.set(false);
        },
        error: (error: ApiError) => {
          this.loading.set(false);
          this.errorMessage.set(error.detail);
        },
      });
    }
  }

  /** Mensaje del primer error; `formatMessage` reemplaza al genérico de formato (pattern, min, max). */
  protected error(name: string, label: string, formatMessage?: string): string {
    const control = this.form.get(name);
    if (formatMessage && (control?.hasError('pattern') || control?.hasError('min') || control?.hasError('max'))) {
      return formatMessage;
    }
    return controlError(control, label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.concurrentChange.set(false);
    const value = this.form.getRawValue();
    const data: VehicleData = {
      modelId: value.modelId!,
      categoryId: value.categoryId!,
      vin: value.vin?.trim().toUpperCase() || null,
      manufactureYear: Number(value.manufactureYear),
      color: value.color?.trim() || null,
      fuelType: value.fuelType!,
      transmission: value.transmission!,
      seats: Number(value.seats),
      mileageKm: Number(value.mileageKm),
      dailyRate: Number(value.dailyRate),
      gpsDeviceId: value.gpsDeviceId?.trim() || null,
      insurancePolicy: value.insurancePolicy?.trim() || null,
      insuranceExpiry: toIsoDate(value.insuranceExpiry),
      soatExpiry: toIsoDate(value.soatExpiry),
      technicalReviewExpiry: toIsoDate(value.technicalReviewExpiry),
    };
    const id = this.id();
    const request$: Observable<Vehicle> = id
      ? this.vehicles.update(id, { ...data, version: this.version })
      : this.vehicles.create({ ...data, plate: value.plate!.trim().toUpperCase(), initialStatus: value.initialStatus! });

    request$.subscribe({
      next: (vehicle) => {
        this.notifications.success(id ? 'Vehículo actualizado' : `Vehículo ${vehicle.plate} registrado`);
        void this.router.navigate(['/flota/vehiculos', vehicle.id]);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        const field = ERROR_FIELDS[error.code];
        if (field) {
          this.form.get(field)?.setErrors({ server: error.detail });
          this.form.get(field)?.markAsTouched();
          return;
        }
        if (error.code === 'CONCURRENT_MODIFICATION') {
          this.concurrentChange.set(true);
        }
        const unmatched = applyServerErrors(this.form, error);
        this.errorMessage.set(unmatched.join(' ') || (error.fieldErrors.length ? '' : error.detail));
      },
    });
  }

  protected reload(): void {
    this.concurrentChange.set(false);
    this.errorMessage.set('');
    this.ngOnInit();
  }

  private patch(vehicle: Vehicle): void {
    this.version = vehicle.version;
    this.form.patchValue({
      plate: vehicle.plate,
      brandId: vehicle.brandId,
      categoryId: vehicle.categoryId,
      manufactureYear: vehicle.manufactureYear,
      vin: vehicle.vin ?? '',
      color: vehicle.color ?? '',
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission,
      seats: vehicle.seats,
      mileageKm: vehicle.mileageKm,
      dailyRate: vehicle.dailyRate,
      gpsDeviceId: vehicle.gpsDeviceId ?? '',
      insurancePolicy: vehicle.insurancePolicy ?? '',
      insuranceExpiry: fromIsoDate(vehicle.insuranceExpiry),
      soatExpiry: fromIsoDate(vehicle.soatExpiry),
      technicalReviewExpiry: fromIsoDate(vehicle.technicalReviewExpiry),
    });
    // El modelo se asigna después de la marca para que la lista de modelos ya esté filtrada.
    this.form.controls.modelId.setValue(vehicle.modelId);
  }
}
