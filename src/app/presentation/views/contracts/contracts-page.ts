import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { ContractStatus } from '../../../core/models/client.models';
import {
  CONTRACT_STATUS_LABELS,
  ContractQuery,
  ContractSummary,
  contractBadgeStatus,
  contractStatusLabel,
} from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

type Tab = 'all' | 'requests';

/** Tabla de alquileres con pestaña de solicitudes pendientes (Fig. 17, PRD-06 HU-06-07). */
@Component({
  selector: 'fs-contracts-page',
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
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './contracts-page.html',
  styleUrl: './contracts-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractsPage {
  private readonly contracts = inject(ContractService);
  private readonly router = inject(Router);

  protected readonly statusLabels: Record<string, string> = CONTRACT_STATUS_LABELS;
  protected readonly statuses = Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[];
  protected readonly columns = ['contractNumber', 'vehicle', 'client', 'period', 'status', 'balanceDue'];
  protected readonly badge = contractBadgeStatus;
  protected readonly label = contractStatusLabel;

  protected readonly tab = signal<Tab>(inject(ActivatedRoute).snapshot.queryParamMap.get('tab') === 'solicitudes' ? 'requests' : 'all');
  protected readonly search = signal('');
  protected readonly status = signal<ContractStatus | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly sort = signal('startDate,desc');

  private readonly debouncedSearch = toSignal(toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()), {
    initialValue: '',
  });

  private readonly query = computed<ContractQuery>(() => {
    const requests = this.tab() === 'requests';
    return {
      q: this.debouncedSearch().trim() || null,
      status: requests ? null : this.status() || null,
      pendingApproval: requests || null,
      page: this.pageIndex(),
      size: this.pageSize(),
      sort: requests ? 'startDate,asc' : this.sort(),
    };
  });

  protected readonly result = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.contracts.list(params),
  });

  /** Contador de la pestaña de solicitudes. */
  protected readonly pending = rxResource({
    stream: () => this.contracts.list({ pendingApproval: true, size: 1 }),
  });
  protected readonly pendingCount = computed(() => (this.pending.hasValue() ? this.pending.value().totalElements : 0));

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    this.pageIndex.set(0);
    void this.router.navigate([], { queryParams: { tab: tab === 'requests' ? 'solicitudes' : null }, replaceUrl: true });
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected onSort(sort: Sort): void {
    this.sort.set(sort.direction ? `${sort.active},${sort.direction}` : 'startDate,desc');
  }

  protected open(contract: ContractSummary): void {
    void this.router.navigate(['/contratos', contract.id]);
  }
}
