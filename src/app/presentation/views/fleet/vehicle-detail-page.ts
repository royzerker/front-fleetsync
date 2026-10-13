import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import {
  FUEL_LABELS,
  MANUAL_STATUSES,
  TRANSMISSION_LABELS,
  VEHICLE_STATUS_LABELS,
  Vehicle,
  VehicleImage,
} from '../../../core/models/fleet.models';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { VehicleMaintenance } from '../maintenance/vehicle-maintenance';
import { VehicleRoute } from './vehicle-route';
import { VehicleStatusDialog } from './vehicle-status-dialog';

/** Detalle del vehículo: datos, documentos, fotos e historial de estados (PRD-03 HU-03-04 y HU-03-06). */
@Component({
  selector: 'fs-vehicle-detail-page',
  imports: [
    RouterLink,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
    VehicleRoute,
    VehicleMaintenance,
  ],
  templateUrl: './vehicle-detail-page.html',
  styleUrl: './vehicle-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleDetailPage {
  private readonly vehicles = inject(VehicleService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
  protected readonly fuelLabels = FUEL_LABELS;
  protected readonly transmissionLabels = TRANSMISSION_LABELS;
  protected readonly uploading = signal(false);
  protected readonly canSeeRoute = computed(() => this.auth.hasPermission('tracking.read'));
  protected readonly canSeeMaintenance = computed(() => this.auth.hasPermission('maintenance.read'));
  private readonly tick = signal(0);

  protected readonly vehicle = rxResource({
    params: () => ({ id: this.id(), tick: this.tick() }),
    stream: ({ params }) => this.vehicles.get(params.id),
  });

  protected readonly history = rxResource({
    params: () => ({ id: this.id(), tick: this.tick() }),
    stream: ({ params }) => this.vehicles.statusHistory(params.id),
  });

  /** Imágenes con actualización optimista tras subir, ordenar o borrar. */
  protected readonly imageOverride = signal<VehicleImage[] | null>(null);
  protected readonly images = computed(
    () => this.imageOverride() ?? (this.vehicle.hasValue() ? this.vehicle.value().images : []),
  );

  protected readonly loadError = computed(() => {
    const error = this.vehicle.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly canEditImages = computed(() => {
    this.auth.user();
    return this.auth.hasPermission('vehicle.update');
  });

  protected canChangeStatus(vehicle: Vehicle): boolean {
    return vehicle.active && MANUAL_STATUSES.includes(vehicle.status);
  }

  protected changeStatus(vehicle: Vehicle): void {
    this.dialog
      .open(VehicleStatusDialog, { data: { vehicle }, width: '560px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.notifications.error('La imagen supera el máximo de 5 MB.');
      return;
    }
    this.uploading.set(true);
    this.vehicles.uploadImage(this.id(), file).subscribe({
      next: (images) => {
        this.uploading.set(false);
        this.imageOverride.set(images);
        this.notifications.success('Imagen agregada');
      },
      error: (error: ApiError) => {
        this.uploading.set(false);
        this.notifications.error(error.detail);
      },
    });
  }

  protected setPrimary(image: VehicleImage): void {
    this.vehicles.setPrimaryImage(this.id(), image.id).subscribe({
      next: (images) => this.imageOverride.set(images),
      error: (error: ApiError) => this.notifications.error(error.detail),
    });
  }

  protected deleteImage(image: VehicleImage): void {
    this.dialog
      .open(ConfirmDialog, {
        data: { title: 'Eliminar imagen', message: 'La imagen se eliminará del vehículo y del catálogo.', confirmLabel: 'Eliminar', danger: true },
        width: '420px',
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() =>
        this.vehicles.deleteImage(this.id(), image.id).subscribe({
          next: (images) => this.imageOverride.set(images),
          error: (error: ApiError) => this.notifications.error(error.detail),
        }),
      );
  }

  /** Un mantenimiento cambió el estado del vehículo: recarga cabecera e historial. */
  protected refresh(): void {
    this.reload();
  }

  private reload(): void {
    this.imageOverride.set(null);
    this.tick.update((value) => value + 1);
  }
}
