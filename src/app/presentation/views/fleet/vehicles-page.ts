import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import {
  MANUAL_STATUSES,
  VEHICLE_STATUS_LABELS,
  VehicleQuery,
  VehicleStatus,
  VehicleSummary,
} from '../../../core/models/fleet.models';
import { FleetCatalogService } from '../../../core/services/fleet-catalog.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { VehicleStatusDialog } from './vehicle-status-dialog';

/** Listado interno de la flota (PRD-03 HU-03-07). */
@Component({
  selector: 'fs-vehicles-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    PenCurrencyPipe,
    LimaDatePipe,
    DecimalPipe,
  ],
  templateUrl: './vehicles-page.html',
  styleUrl: './vehicles-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehiclesPage {
  private readonly vehicles = inject(VehicleService);
  private readonly catalogs = inject(FleetCatalogService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
  protected readonly statuses = Object.keys(VEHICLE_STATUS_LABELS) as VehicleStatus[];
  protected readonly manualStatuses = MANUAL_STATUSES;
  protected readonly columns = ['vehicle', 'category', 'status', 'dailyRate', 'mileageKm', 'documents', 'actions'];

  protected readonly search = signal('');
  protected readonly status = signal<VehicleStatus | ''>('');
  protected readonly categoryId = signal('');
  protected readonly brandId = signal('');
  protected readonly active = signal<'true' | 'false' | ''>('true');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly sort = signal('plate,asc');
  private readonly refreshTick = signal(0);

  protected readonly categories = toSignal(this.catalogs.categories(), { initialValue: [] });
  protected readonly brands = toSignal(this.catalogs.brands(), { initialValue: [] });

  private readonly debouncedSearch = toSignal(
    toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' },
  );

  private readonly query = computed<VehicleQuery>(() => ({
    q: this.debouncedSearch().trim() || null,
    status: this.status() || null,
    categoryId: this.categoryId() || null,
    brandId: this.brandId() || null,
    active: this.active() === '' ? null : this.active() === 'true',
    page: this.pageIndex(),
    size: this.pageSize(),
    sort: this.sort(),
  }));

  protected readonly result = rxResource({
    params: () => ({ ...this.query(), tick: this.refreshTick() }),
    stream: ({ params }) => this.vehicles.list(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected onSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected resetPage(): void {
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected onSort(sort: Sort): void {
    this.sort.set(sort.direction ? `${sort.active},${sort.direction}` : 'plate,asc');
  }

  protected open(vehicle: VehicleSummary): void {
    void this.router.navigate(['/flota/vehiculos', vehicle.id]);
  }

  protected changeStatus(vehicle: VehicleSummary): void {
    this.dialog
      .open(VehicleStatusDialog, { data: { vehicle }, width: '560px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  protected toggleActive(vehicle: VehicleSummary): void {
    const activate = !vehicle.active;
    const data: ConfirmDialogData = activate
      ? { title: 'Reactivar vehículo', message: `${vehicle.plate} volverá a la flota activa.`, confirmLabel: 'Reactivar' }
      : {
          title: 'Dar de baja',
          message: `${vehicle.plate} dejará de aparecer en la flota activa y en el catálogo. Su historial se conserva.`,
          confirmLabel: 'Dar de baja',
          danger: true,
        };
    this.dialog
      .open(ConfirmDialog, { data, width: '440px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() =>
        this.vehicles.setActive(vehicle.id, activate).subscribe({
          next: () => {
            this.notifications.success(activate ? 'Vehículo reactivado' : 'Vehículo dado de baja');
            this.reload();
          },
          error: (error: ApiError) => this.notifications.error(error.detail),
        }),
      );
  }

  protected canChangeStatus(vehicle: VehicleSummary): boolean {
    return vehicle.active && this.manualStatuses.includes(vehicle.status);
  }

  private reload(): void {
    this.refreshTick.update((tick) => tick + 1);
  }
}
