import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { Contract } from '../../../core/models/contract.models';
import {
  ContractSla,
  MEASUREMENT_PERIOD_LABELS,
  formatMeasure,
  formatThreshold,
} from '../../../core/models/sla.models';
import { NotificationService } from '../../../core/services/notification.service';
import { SlaService } from '../../../core/services/sla.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { toIsoDate } from '../../../shared/forms/dates';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { SlaFormData, SlaFormDialog } from './sla-form-dialog';
import { SlaHistoryDialog } from './sla-history-dialog';
import { SlaMeasurementData, SlaMeasurementDialog } from './sla-measurement-dialog';

/** SLA del contrato con su última medición y acciones (PRD-07 HU-07-02, 07-04 y 07-06). */
@Component({
  selector: 'fs-contract-slas',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatProgressBarModule, StatusBadge, HasPermissionDirective, LimaDatePipe],
  template: `
    <div class="head">
      <h2>Niveles de servicio (SLA)</h2>
      @if (editable()) {
        <button mat-stroked-button type="button" *fsHasPermission="'sla.manage'" (click)="add()">
          <mat-icon>add</mat-icon>Agregar SLA
        </button>
      }
    </div>
    @if (slas.isLoading() && !slas.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando SLA" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }
    @if (slas.hasValue()) {
      <ul class="list">
        @for (s of slas.value(); track s.id) {
          <li [class.inactive]="!s.active">
            <span class="main">
              <strong>{{ s.metric.name }} {{ threshold(s) }}</strong>
              <span class="muted">
                {{ periodLabels[s.measurementPeriod] }} · penalidad {{ s.penaltyPct }} %{{ s.active ? '' : ' · desactivado' }}
              </span>
            </span>
            <span class="last">
              @if (s.lastMeasurement; as m) {
                <span class="value fs-numeric">{{ measure(m.measuredValue, s.metric.unit) }}</span>
                <span class="muted fs-numeric">{{ m.periodStart | limaDate }} – {{ m.periodEnd | limaDate }}</span>
              } @else {
                <span class="muted">{{ s.metric.automatic ? 'Se mide al cerrar cada periodo' : 'Medición manual' }}</span>
              }
            </span>
            <span class="side">
              <fs-status-badge [status]="badge(s)" />
              @if (s.measurementCount > 0) {
                <span class="muted fs-numeric">{{ s.compliantCount }}/{{ s.measurementCount }} conformes</span>
              }
            </span>
            <button mat-icon-button type="button" class="menu" [matMenuTriggerFor]="menu"
              [attr.aria-label]="'Acciones del SLA ' + s.metric.name">
              <mat-icon>more_vert</mat-icon>
            </button>
            <mat-menu #menu="matMenu" xPosition="before">
              <button mat-menu-item type="button" (click)="history(s)">
                <mat-icon>history</mat-icon>Historial de mediciones
              </button>
              @if (canManage()) {
                @if (!s.metric.automatic && s.active && measurable()) {
                  <button mat-menu-item type="button" (click)="measureManually(s)">
                    <mat-icon>edit_note</mat-icon>Registrar medición
                  </button>
                }
                @if (s.measurementCount === 0 && editable()) {
                  <button mat-menu-item type="button" (click)="edit(s)">
                    <mat-icon>edit</mat-icon>Editar
                  </button>
                }
                <button mat-menu-item type="button" (click)="toggle(s)">
                  <mat-icon>{{ s.active ? 'pause_circle' : 'play_circle' }}</mat-icon>{{ s.active ? 'Desactivar' : 'Activar' }}
                </button>
              }
            </mat-menu>
          </li>
        } @empty {
          <li class="empty">Este contrato no tiene SLA acordados.</li>
        }
      </ul>
    }
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--fs-space-2);
      margin-bottom: var(--fs-space-2); }
    .head button { white-space: nowrap; }
    h2 { margin: 0; font-size: var(--fs-text-lg); }
    .error { color: var(--fs-danger); }
    .list { margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto 40px; align-items: center;
      gap: var(--fs-space-3); padding: var(--fs-space-3) 0; border-top: 1px solid var(--fs-border); }
    li.inactive .main strong, li.inactive .value { color: var(--fs-text-subtle); }
    .main, .last { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .side { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    .value { font-weight: 600; }
    .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .menu { color: var(--fs-text-muted); }
    .empty { display: block; padding: var(--fs-space-4) 0; text-align: center; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    @media (max-width: 599.98px) {
      li { grid-template-columns: minmax(0, 1fr) 40px; }
      .main { grid-column: 1; }
      .menu { grid-column: 2; grid-row: 1; }
      .last, .side { grid-column: 1 / -1; }
      .side { flex-direction: row; align-items: center; justify-content: flex-start; gap: var(--fs-space-2); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractSlas {
  private readonly slaService = inject(SlaService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly contract = input.required<Contract>();

  protected readonly periodLabels = MEASUREMENT_PERIOD_LABELS;
  protected readonly canManage = computed(() => this.auth.hasPermission('sla.manage'));
  /** HU-07-02: se agregan y editan SLA en contratos PENDIENTE o ACTIVO. */
  protected readonly editable = computed(() => ['PENDIENTE', 'ACTIVO'].includes(this.contract().status));
  /** Con el vehículo entregado ya hay periodo que medir. */
  protected readonly measurable = computed(() => {
    const c = this.contract();
    return ['ACTIVO', 'VENCIDO', 'COMPLETADO'].includes(c.status) || !!c.actualReturnDate;
  });
  private readonly tick = signal(0);

  protected readonly slas = rxResource({
    params: () => ({ id: this.contract().id, tick: this.tick() }),
    stream: ({ params }) => this.slaService.forContract(params.id),
  });
  protected readonly loadError = computed(() => {
    const error = this.slas.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected threshold(s: ContractSla): string {
    return formatThreshold(s.metric.operatorSymbol, s.thresholdValue, s.metric.unit);
  }

  protected measure(value: number, unit: string): string {
    return formatMeasure(value, unit);
  }

  protected badge(s: ContractSla): string {
    if (!s.lastMeasurement) {
      return 'SIN_MEDICION';
    }
    return s.lastMeasurement.compliant ? 'CUMPLE' : 'INCUMPLE';
  }

  protected add(): void {
    const data: SlaFormData = {
      contractId: this.contract().id,
      usedMetricIds: (this.slas.value() ?? []).map((s) => s.metric.id),
    };
    this.openForm(data);
  }

  protected edit(sla: ContractSla): void {
    this.openForm({ contractId: this.contract().id, sla, usedMetricIds: [] });
  }

  protected measureManually(sla: ContractSla): void {
    const c = this.contract();
    const today = toIsoDate(new Date())!;
    const data: SlaMeasurementData = {
      sla,
      minDate: c.startDate,
      maxDate: c.actualReturnDate && c.actualReturnDate < today ? c.actualReturnDate : today,
    };
    this.dialog
      .open(SlaMeasurementDialog, { data, width: '520px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  protected history(sla: ContractSla): void {
    this.dialog.open(SlaHistoryDialog, { data: { sla, onChanged: () => this.reload() }, width: '620px', maxWidth: '95vw' });
  }

  protected toggle(sla: ContractSla): void {
    this.slaService.setActive(sla.id, !sla.active).subscribe({
      next: (saved) => {
        this.notifications.success(saved.active ? 'SLA activado' : 'SLA desactivado: deja de medirse');
        this.reload();
      },
      error: (error: ApiError) => this.notifications.error(error.detail),
    });
  }

  private openForm(data: SlaFormData): void {
    this.dialog
      .open(SlaFormDialog, { data, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.reload());
  }

  private reload(): void {
    this.tick.update((t) => t + 1);
  }
}
