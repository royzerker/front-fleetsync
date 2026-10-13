import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Observable, filter } from 'rxjs';

import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  ALERT_TYPE_LABELS,
  Alert,
  AlertSeverity,
  AlertStatus,
  AlertType,
  alertLinkRoute,
} from '../../../core/models/alert.models';
import { ApiError } from '../../../core/models/api-error';
import { NotificationService } from '../../../core/services/notification.service';
import { AlertService } from '../../../core/services/alert.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SimpleFormDialog, SimpleFormDialogData } from '../../../shared/components/simple-form-dialog/simple-form-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LiveIndicator } from '../../../shared/components/live-indicator/live-indicator';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';

/** Bandeja de alertas operativas (PRD-09 HU-09-03). */
@Component({
  selector: 'fs-alerts-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    LiveIndicator,
  ],
  templateUrl: './alerts-page.html',
  styleUrl: './alerts-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsPage {
  private readonly alerts = inject(AlertService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly realtime = inject(RealtimeService);

  protected readonly typeLabels: Record<string, string> = ALERT_TYPE_LABELS;
  protected readonly types = Object.keys(ALERT_TYPE_LABELS) as AlertType[];
  protected readonly severityLabels = ALERT_SEVERITY_LABELS;
  protected readonly severities = Object.keys(ALERT_SEVERITY_LABELS) as AlertSeverity[];
  protected readonly statusLabels = ALERT_STATUS_LABELS;
  protected readonly statuses = Object.keys(ALERT_STATUS_LABELS) as AlertStatus[];
  protected readonly columns = ['severity', 'alert', 'type', 'triggerDate', 'status', 'actions'];

  protected readonly status = signal<AlertStatus | ''>('ABIERTA');
  protected readonly type = signal<AlertType | ''>('');
  protected readonly severity = signal<AlertSeverity | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  private readonly tick = signal(0);

  protected readonly result = rxResource({
    params: () => ({
      status: this.status() || null,
      type: this.type() || null,
      severity: this.severity() || null,
      page: this.pageIndex(),
      size: this.pageSize(),
      sort: 'createdAt,desc',
      tick: this.tick(),
    }),
    stream: ({ params }) => this.alerts.list(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  constructor() {
    // Una alerta nueva llega como notificación: refresca la bandeja sin recargar la página.
    this.realtime.watch('/user/queue/notifications').subscribe(() => this.reload());
  }

  protected route(alert: Alert): string[] | null {
    return alertLinkRoute(alert.link, 'staff');
  }

  protected resetPage(): void {
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected isOpen(alert: Alert): boolean {
    return alert.status === 'ABIERTA' || alert.status === 'LEIDA';
  }

  protected markRead(alert: Alert): void {
    this.run(this.alerts.markRead(alert.id), 'Alerta marcada como leída');
  }

  protected resolve(alert: Alert): void {
    this.run(this.alerts.resolve(alert.id), 'Alerta resuelta');
  }

  protected dismiss(alert: Alert): void {
    const data: SimpleFormDialogData = {
      title: 'Descartar alerta',
      submitLabel: 'Descartar',
      fields: [{ key: 'reason', label: 'Motivo', required: true, maxLength: 200, hint: alert.title }],
      save: (values) => this.alerts.dismiss(alert.id, values['reason'].trim()),
    };
    this.dialog
      .open(SimpleFormDialog, { data, width: '480px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success('Alerta descartada');
        this.reload();
      });
  }

  private run(action: Observable<Alert>, message: string): void {
    action.subscribe({
      next: () => {
        this.notifications.success(message);
        this.reload();
      },
      error: (error: ApiError) => this.notifications.error(error.detail),
    });
  }

  private reload(): void {
    this.tick.update((tick) => tick + 1);
  }
}
