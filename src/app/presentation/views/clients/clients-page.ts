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
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import {
  CLIENT_STATUS_LABELS,
  CLIENT_TYPE_LABELS,
  Client,
  ClientPaymentStatus,
  ClientQuery,
  ClientStatus,
  ClientSummary,
  ClientType,
  PAYMENT_STATUS_LABELS,
} from '../../../core/models/client.models';
import { ClientService } from '../../../core/services/client.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { ClientFormDialog, ClientFormDialogData } from './client-form-dialog';
import { ClientStatusDialog, ClientStatusDialogData } from './client-status-dialog';

/** Tabla de clientes con estado de pago (Fig. 16, PRD-02 HU-02-01). */
@Component({
  selector: 'fs-clients-page',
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
  ],
  templateUrl: './clients-page.html',
  styleUrl: './clients-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsPage {
  private readonly clients = inject(ClientService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly statusLabels: Record<string, string> = CLIENT_STATUS_LABELS;
  protected readonly paymentLabels = PAYMENT_STATUS_LABELS;
  protected readonly typeLabels: Record<string, string> = CLIENT_TYPE_LABELS;
  protected readonly statuses = Object.keys(CLIENT_STATUS_LABELS) as ClientStatus[];
  protected readonly paymentStatuses = Object.keys(PAYMENT_STATUS_LABELS) as ClientPaymentStatus[];
  protected readonly types = Object.keys(CLIENT_TYPE_LABELS) as ClientType[];
  protected readonly columns = ['fullName', 'document', 'contact', 'paymentStatus', 'overdueAmount', 'status', 'actions'];

  protected readonly search = signal('');
  protected readonly status = signal<ClientStatus | ''>('');
  /** `?paymentStatus=MOROSO` desde la tarjeta "Clientes morosos" del dashboard (PRD-10 HU-10-01). */
  protected readonly paymentStatus = signal<ClientPaymentStatus | ''>(
    (inject(ActivatedRoute).snapshot.queryParamMap.get('paymentStatus') as ClientPaymentStatus | null) ?? '',
  );
  protected readonly clientType = signal<ClientType | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly sort = signal('fullName,asc');
  private readonly refreshTick = signal(0);

  private readonly debouncedSearch = toSignal(
    toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' },
  );

  private readonly query = computed<ClientQuery>(() => ({
    q: this.debouncedSearch().trim() || null,
    status: this.status() || null,
    paymentStatus: this.paymentStatus() || null,
    clientType: this.clientType() || null,
    page: this.pageIndex(),
    size: this.pageSize(),
    sort: this.sort(),
  }));

  protected readonly result = rxResource({
    params: () => ({ ...this.query(), tick: this.refreshTick() }),
    stream: ({ params }) => this.clients.list(params),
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
    this.sort.set(sort.direction ? `${sort.active},${sort.direction}` : 'fullName,asc');
  }

  protected create(): void {
    const data: ClientFormDialogData = { canChangeDocument: true };
    this.dialog
      .open(ClientFormDialog, { data, width: '640px', maxWidth: '95vw', autoFocus: 'first-tabbable' })
      .afterClosed()
      .pipe(filter((client): client is Client => !!client))
      .subscribe((client) => void this.router.navigate(['/clientes', client.id]));
  }

  protected edit(summary: ClientSummary): void {
    this.clients.get(summary.id).subscribe((client) => {
      const data: ClientFormDialogData = { client, canChangeDocument: this.auth.user()?.role === 'ADMINISTRADOR' };
      this.dialog
        .open(ClientFormDialog, { data, width: '640px', maxWidth: '95vw' })
        .afterClosed()
        .pipe(filter(Boolean))
        .subscribe(() => this.reload());
    });
  }

  protected changeStatus(client: ClientSummary, target?: ClientStatus): void {
    const data: ClientStatusDialogData = { client, target };
    this.dialog
      .open(ClientStatusDialog, { data, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  private reload(): void {
    this.refreshTick.update((tick) => tick + 1);
  }
}
