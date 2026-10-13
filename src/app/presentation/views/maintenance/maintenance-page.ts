import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import {
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_TYPE_LABELS,
  Maintenance,
  MaintenanceStatus,
  MaintenanceType,
} from '../../../core/models/maintenance.models';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { monthGrid } from '../../../shared/forms/calendar';
import { toIsoDate } from '../../../shared/forms/dates';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { MaintenanceActions } from './maintenance-actions';

type View = 'table' | 'calendar';
const MONTHS = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

/** Mantenimientos: tabla y calendario mensual con acciones según estado (PRD-05 HU-05-05). */
@Component({
  selector: 'fs-maintenance-page',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTooltipModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './maintenance-page.html',
  styleUrl: './maintenance-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenancePage {
  private readonly api = inject(MaintenanceService);
  protected readonly actions = inject(MaintenanceActions);

  protected readonly typeLabels: Record<string, string> = MAINTENANCE_TYPE_LABELS;
  protected readonly types = Object.keys(MAINTENANCE_TYPE_LABELS) as MaintenanceType[];
  protected readonly statusLabels: Record<string, string> = MAINTENANCE_STATUS_LABELS;
  protected readonly statuses = Object.keys(MAINTENANCE_STATUS_LABELS) as MaintenanceStatus[];
  protected readonly columns = ['vehicle', 'type', 'scheduledDate', 'workshop', 'status', 'cost', 'actions'];
  protected readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  protected readonly view = signal<View>('table');
  protected readonly status = signal<MaintenanceStatus | ''>('');
  protected readonly type = signal<MaintenanceType | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  private readonly tick = signal(0);

  protected readonly monthLabel = computed(() => {
    const label = MONTHS.format(this.month());
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
  protected readonly grid = computed(() => monthGrid(this.month().getFullYear(), this.month().getMonth()));

  protected readonly result = rxResource({
    params: () => {
      const calendar = this.view() === 'calendar';
      const grid = this.grid();
      return {
        status: this.status() || null,
        type: this.type() || null,
        from: calendar ? grid[0][0].iso : null,
        to: calendar ? grid[grid.length - 1][6].iso : null,
        page: calendar ? 0 : this.pageIndex(),
        size: calendar ? 300 : this.pageSize(),
        sort: 'scheduledDate,asc',
        tick: this.tick(),
      };
    },
    stream: ({ params }) => this.api.list(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly byDay = computed(() => {
    const map = new Map<string, Maintenance[]>();
    for (const m of this.rows()) {
      map.set(m.scheduledDate, [...(map.get(m.scheduledDate) ?? []), m]);
    }
    return map;
  });
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected shiftMonth(delta: number): void {
    const m = this.month();
    this.month.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
  }

  protected goToday(): void {
    this.month.set(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected scheduleOn(date?: Date): void {
    const today = toIsoDate(new Date())!;
    this.run(this.actions.schedule(date && toIsoDate(date)! >= today ? { date } : {}));
  }

  protected run(action: Observable<unknown>): void {
    action.subscribe(() => this.tick.update((t) => t + 1));
  }
}
