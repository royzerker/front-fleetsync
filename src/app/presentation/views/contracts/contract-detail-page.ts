import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { filter, of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import {
  BILLING_FREQUENCY_LABELS,
  Contract,
  contractBadgeStatus,
  contractStatusLabel,
} from '../../../core/models/contract.models';
import { ContractService, saveBlob } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SimpleFormDialog, SimpleFormDialogData } from '../../../shared/components/simple-form-dialog/simple-form-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { ContractSlas } from '../sla/contract-slas';
import { ApproveDialog } from './approve-dialog';
import { InspectionDialog, InspectionDialogData, InspectionMode } from './inspection-dialog';

/** Detalle del contrato con acciones según estado y permisos (PRD-06 HU-06-08). */
@Component({
  selector: 'fs-contract-detail-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTableModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
    ContractSlas,
  ],
  templateUrl: './contract-detail-page.html',
  styleUrl: './contract-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractDetailPage {
  private readonly contracts = inject(ContractService);
  private readonly vehicles = inject(VehicleService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly frequencyLabels = BILLING_FREQUENCY_LABELS;
  protected readonly badge = contractBadgeStatus;
  protected readonly label = contractStatusLabel;
  protected readonly invoiceColumns = ['invoiceNumber', 'issueDate', 'dueDate', 'totalAmount', 'balanceDue', 'status'];
  protected readonly downloading = signal(false);
  protected readonly canSeeSla = computed(() => this.auth.hasPermission('sla.read'));
  private readonly tick = signal(0);

  protected readonly contract = rxResource({
    params: () => ({ id: this.id(), tick: this.tick() }),
    stream: ({ params }) => this.contracts.get(params.id),
  });

  protected readonly invoices = rxResource({
    params: () => ({ id: this.id(), tick: this.tick(), allowed: this.auth.hasPermission('invoice.read') }),
    stream: ({ params }) => (params.allowed ? this.contracts.invoices(params.id) : of([])),
  });

  protected readonly loadError = computed(() => {
    const error = this.contract.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly delivery = computed(() =>
    this.contract.hasValue() ? this.contract.value().inspections.find((i) => i.inspectionType === 'ENTREGA') ?? null : null,
  );
  protected readonly returned = computed(() =>
    this.contract.hasValue() ? this.contract.value().inspections.find((i) => i.inspectionType === 'DEVOLUCION') ?? null : null,
  );

  protected isPendingReview(c: Contract): boolean {
    return c.status === 'PENDIENTE' && !c.approved;
  }

  protected isRunning(c: Contract): boolean {
    return c.status === 'ACTIVO' || c.status === 'VENCIDO';
  }

  protected approve(c: Contract): void {
    this.dialog
      .open(ApproveDialog, { data: { contract: c }, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  protected reject(c: Contract): void {
    this.reason(c, 'Rechazar solicitud', 'Rechazar', (reason) => this.contracts.reject(c.id, reason), 'Solicitud rechazada');
  }

  protected cancelPending(c: Contract): void {
    this.reason(c, 'Cancelar contrato', 'Cancelar contrato', (reason) => this.contracts.cancel(c.id, reason), 'Contrato cancelado');
  }

  protected deliver(c: Contract): void {
    // El acta de entrega parte del kilometraje actual del vehículo.
    this.vehicles.get(c.vehicleId).subscribe({
      next: (vehicle) => this.openInspection(c, 'deliver', vehicle.mileageKm),
      error: (error: ApiError) => this.notifications.error(error.detail),
    });
  }

  protected receive(c: Contract, mode: InspectionMode): void {
    this.openInspection(c, mode, this.delivery()?.mileageKm ?? 0);
  }

  protected downloadPdf(c: Contract): void {
    this.downloading.set(true);
    this.contracts.pdf(c.id).subscribe({
      next: (blob) => {
        saveBlob(blob, `contrato-${c.contractNumber}.pdf`);
        this.downloading.set(false);
      },
      error: (error: ApiError) => {
        this.downloading.set(false);
        this.notifications.error(error.detail);
      },
    });
  }

  private openInspection(contract: Contract, mode: InspectionMode, baseMileage: number): void {
    const data: InspectionDialogData = { contract, mode, baseMileage };
    this.dialog
      .open(InspectionDialog, { data, width: '640px', maxWidth: '95vw', autoFocus: 'first-tabbable' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  private reason(
    c: Contract,
    title: string,
    submitLabel: string,
    action: (reason: string) => ReturnType<ContractService['reject']>,
    success: string,
  ): void {
    const data: SimpleFormDialogData = {
      title,
      submitLabel,
      fields: [{ key: 'reason', label: 'Motivo', required: true, maxLength: 255, hint: `${c.contractNumber} · ${c.clientName}` }],
      save: (values) => action(values['reason'].trim()),
    };
    this.dialog
      .open(SimpleFormDialog, { data, width: '480px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success(success);
        this.reload();
      });
  }

  private reload(): void {
    this.tick.update((tick) => tick + 1);
  }
}
