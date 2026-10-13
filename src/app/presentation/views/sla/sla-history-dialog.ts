import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { ComplianceRecord, ContractSla, formatMeasure, formatThreshold } from '../../../core/models/sla.models';
import { NotificationService } from '../../../core/services/notification.service';
import { SlaService } from '../../../core/services/sla.service';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

export interface SlaHistoryData {
  sla: ContractSla;
  /** Se eliminó una medición: quien abrió el diálogo recarga. */
  onChanged?: () => void;
}

/** Historial de mediciones de un SLA (PRD-07 HU-07-06). El ADMINISTRADOR puede eliminar una manual (RN-07-04). */
@Component({
  selector: 'fs-sla-history-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, RouterLink, StatusBadge,
    LimaDatePipe, PenCurrencyPipe],
  template: `
    <h2 mat-dialog-title>{{ sla.metric.name }}</h2>
    <mat-dialog-content>
      <p class="context">Acuerdo {{ threshold }} · penalidad {{ sla.penaltyPct }} %</p>
      @if (records.isLoading() && !records.hasValue()) {
        <mat-progress-bar mode="indeterminate" aria-label="Cargando mediciones" />
      }
      <ul class="list">
        @for (r of records.value() ?? []; track r.id) {
          <li>
            <span class="main">
              <span class="value fs-numeric">{{ measure(r) }}</span>
              <span class="muted fs-numeric">{{ r.periodStart | limaDate }} – {{ r.periodEnd | limaDate }}{{ r.manual ? ' · manual' : '' }}</span>
              @if (r.notes) {
                <span class="muted notes">{{ r.notes }}</span>
              }
            </span>
            <span class="side">
              <fs-status-badge [status]="r.compliant ? 'CUMPLE' : 'INCUMPLE'" />
              @if (r.penaltyAmount !== null) {
                @if (r.penaltyInvoiceId) {
                  <a class="penalty fs-numeric" [routerLink]="['/facturacion/facturas', r.penaltyInvoiceId]" mat-dialog-close>
                    −{{ r.penaltyAmount | penCurrency }} en {{ r.penaltyInvoiceNumber }}
                  </a>
                } @else {
                  <span class="penalty pending fs-numeric">−{{ r.penaltyAmount | penCurrency }} por descontar</span>
                }
              }
              @if (canDelete() && r.manual && !r.penaltyInvoiceId) {
                <button mat-icon-button type="button" class="delete" (click)="remove(r)" matTooltip="Eliminar medición"
                  [attr.aria-label]="'Eliminar medición del ' + r.periodStart">
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </span>
          </li>
        } @empty {
          @if (records.hasValue()) {
            <li class="empty">Aún no hay mediciones. {{ sla.metric.automatic ? 'Se miden cada día al cerrar el periodo.' : 'Regístralas a mano al cerrar cada periodo.' }}</li>
          }
        }
      </ul>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button type="button" mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .context { margin: 0 0 var(--fs-space-2); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .list { margin: 0; padding: 0; list-style: none; }
    li { display: flex; justify-content: space-between; gap: var(--fs-space-3); padding: var(--fs-space-3) 0;
      border-top: 1px solid var(--fs-border); }
    .main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .value { font-weight: 600; }
    .side { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--fs-space-2);
      font-size: var(--fs-text-sm); }
    .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .notes { overflow-wrap: anywhere; }
    .penalty { color: var(--fs-text); }
    .penalty.pending { color: var(--fs-danger); }
    a.penalty { color: var(--fs-primary); }
    .delete { color: var(--fs-text-muted); }
    .empty { justify-content: center; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlaHistoryDialog {
  private readonly slaService = inject(SlaService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly data = inject<SlaHistoryData>(MAT_DIALOG_DATA);
  protected readonly sla = this.data.sla;

  protected readonly threshold = formatThreshold(this.sla.metric.operatorSymbol, this.sla.thresholdValue, this.sla.metric.unit);
  protected readonly canDelete = computed(() => this.auth.user()?.role === 'ADMINISTRADOR' && this.auth.hasPermission('sla.manage'));
  private readonly tick = signal(0);

  protected readonly records = rxResource({
    params: () => ({ id: this.sla.id, tick: this.tick() }),
    stream: ({ params }) => this.slaService.records(params.id),
  });

  protected measure(r: ComplianceRecord): string {
    return formatMeasure(r.measuredValue, r.unit);
  }

  protected remove(r: ComplianceRecord): void {
    this.dialog
      .open(ConfirmDialog, {
        data: {
          title: 'Eliminar medición',
          message: 'La medición y su alerta se eliminarán. Queda registrado en la auditoría.',
          confirmLabel: 'Eliminar',
          danger: true,
        },
        width: '420px',
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() =>
        this.slaService.deleteRecord(r.id).subscribe({
          next: () => {
            this.data.onChanged?.();
            this.notifications.success('Medición eliminada');
            this.tick.update((t) => t + 1);
          },
          error: (error: ApiError) => this.notifications.error(error.detail),
        }),
      );
  }
}
