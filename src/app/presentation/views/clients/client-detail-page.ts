import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { filter, of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { CLIENT_TYPE_LABELS, Client, ClientStatus } from '../../../core/models/client.models';
import { ClientService } from '../../../core/services/client.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { ClientFormDialog, ClientFormDialogData } from './client-form-dialog';
import { ClientStatusDialog, ClientStatusDialogData } from './client-status-dialog';

/** Ficha del cliente: datos, deuda, contratos y facturas (PRD-02 HU-02-05). */
@Component({
  selector: 'fs-client-detail-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTabsModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './client-detail-page.html',
  styleUrl: './client-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientDetailPage {
  private readonly clients = inject(ClientService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly typeLabels: Record<string, string> = CLIENT_TYPE_LABELS;
  protected readonly contractColumns = ['contractNumber', 'vehicle', 'period', 'status', 'totalAmount'];
  protected readonly invoiceColumns = ['invoiceNumber', 'issueDate', 'dueDate', 'totalAmount', 'paidAmount', 'balanceDue', 'status'];
  protected readonly canSeeContracts = computed(() => this.auth.hasPermission('contract.read'));
  protected readonly canSeeInvoices = computed(() => this.auth.hasPermission('invoice.read'));
  private readonly tick = signal(0);

  protected readonly client = rxResource({
    params: () => ({ id: this.id(), tick: this.tick() }),
    stream: ({ params }) => this.clients.get(params.id),
  });

  protected readonly contracts = rxResource({
    params: () => ({ id: this.id(), allowed: this.canSeeContracts() }),
    stream: ({ params }) => (params.allowed ? this.clients.contracts(params.id) : of([])),
  });

  protected readonly invoices = rxResource({
    params: () => ({ id: this.id(), allowed: this.canSeeInvoices(), tick: this.tick() }),
    stream: ({ params }) => (params.allowed ? this.clients.invoices(params.id) : of([])),
  });

  protected readonly loadError = computed(() => {
    const error = this.client.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly isEmpresa = computed(() => this.client.hasValue() && this.client.value().clientType === 'EMPRESA');

  protected edit(client: Client): void {
    const data: ClientFormDialogData = { client, canChangeDocument: this.auth.user()?.role === 'ADMINISTRADOR' };
    this.dialog
      .open(ClientFormDialog, { data, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  protected changeStatus(client: Client, target?: ClientStatus): void {
    const data: ClientStatusDialogData = { client, target };
    this.dialog
      .open(ClientStatusDialog, { data, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  /** Las notas acumulan los motivos de bloqueo con fecha: una línea por entrada. */
  protected noteLines(notes: string | null): string[] {
    return notes ? notes.split('\n').filter((line) => line.trim()) : [];
  }

  private reload(): void {
    this.tick.update((tick) => tick + 1);
  }
}
