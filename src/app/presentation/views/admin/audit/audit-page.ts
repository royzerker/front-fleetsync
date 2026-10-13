import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';

import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, AuditAction, AuditLog, AuditQuery } from '../../../../core/models/admin.models';
import { ApiError } from '../../../../core/models/api-error';
import { AuditLogService } from '../../../../core/services/audit-log.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { LimaDatePipe } from '../../../../shared/pipes/lima-date.pipe';

/** Consulta de la bitácora de auditoría (PRD-01 HU-01-10). */
@Component({
  selector: 'fs-audit-page',
  imports: [
    FormsModule,
    JsonPipe,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeader,
    LimaDatePipe,
  ],
  templateUrl: './audit-page.html',
  styleUrl: './audit-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditPage {
  private readonly auditLogs = inject(AuditLogService);

  protected readonly actionLabels: Record<string, string> = AUDIT_ACTION_LABELS;
  protected readonly actions = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];
  protected readonly entityLabels: Record<string, string> = AUDIT_ENTITY_LABELS;
  protected readonly entities = Object.keys(AUDIT_ENTITY_LABELS);
  protected readonly columns = ['createdAt', 'user', 'action', 'entity', 'ipAddress', 'expand'];

  protected readonly action = signal<AuditAction | ''>('');
  protected readonly entityName = signal('');
  protected readonly fromDate = signal<Date | null>(null);
  protected readonly toDate = signal<Date | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly expanded = signal<string | null>(null);

  private readonly query = computed<AuditQuery>(() => ({
    action: this.action() || null,
    entityName: this.entityName() || null,
    from: startOfDayLima(this.fromDate()),
    to: startOfDayLima(this.toDate(), 1),
    page: this.pageIndex(),
    size: this.pageSize(),
  }));

  protected readonly result = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.auditLogs.search(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly isExpanded = (_index: number, row: AuditLog) => this.expanded() === row.id;

  protected toggle(row: AuditLog): void {
    this.expanded.update((current) => (current === row.id ? null : row.id));
  }

  protected resetPage(): void {
    this.pageIndex.set(0);
  }

  protected clearFilters(): void {
    this.action.set('');
    this.entityName.set('');
    this.fromDate.set(null);
    this.toDate.set(null);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }
}

/** Medianoche en Lima (UTC-5, sin horario de verano) como instante ISO. */
function startOfDayLima(date: Date | null, plusDays = 0): string | null {
  if (!date) {
    return null;
  }
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + plusDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T00:00:00-05:00`;
}
