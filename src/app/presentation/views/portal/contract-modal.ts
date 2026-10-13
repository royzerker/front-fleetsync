import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { filter } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { BILLING_FREQUENCY_LABELS, contractBadgeStatus, contractStatusLabel } from '../../../core/models/contract.models';
import { ContractSla, formatMeasure, formatThreshold } from '../../../core/models/sla.models';
import { ContractService, saveBlob } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { SlaService } from '../../../core/services/sla.service';
import { SimpleFormDialog, SimpleFormDialogData } from '../../../shared/components/simple-form-dialog/simple-form-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** Modal del contrato del cliente (Fig. 12, PRD-06 HU-06-09): datos, PDF y cancelar solicitud pendiente. */
@Component({
  selector: 'fs-contract-modal',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, MatProgressBarModule, StatusBadge, LimaDatePipe, PenCurrencyPipe],
  template: `
    @if (contract.isLoading() && !contract.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando contrato" />
    }
    @if (contract.hasValue()) {
      @let c = contract.value();
      <h2 mat-dialog-title>{{ c.vehicleName }} <span class="plate">{{ c.plate }}</span></h2>
      <mat-dialog-content>
        <div class="status">
          <fs-status-badge [status]="badge(c)" [label]="label(c)" />
          <span class="muted fs-numeric">{{ c.contractNumber }}</span>
        </div>
        @if (c.status === 'PENDIENTE' && !c.approved) {
          <p class="note">Estamos revisando tu solicitud. Te avisaremos por notificación cuando sea aprobada.</p>
        } @else if (c.status === 'PENDIENTE') {
          <p class="note">¡Aprobada! Recoge el vehículo desde el {{ c.startDate | limaDate }} en nuestra oficina.</p>
        } @else if (c.status === 'VENCIDO') {
          <p class="note danger">El plazo venció el {{ c.endDate | limaDate }}. Devuelve el vehículo lo antes posible: cada día de retraso tiene un cargo.</p>
        }
        <dl>
          <dt>Cliente</dt><dd>{{ c.clientName }}</dd>
          <dt>Periodo</dt><dd class="fs-numeric">{{ c.startDate | limaDate }} – {{ c.endDate | limaDate }} ({{ c.days }} días)</dd>
          <dt>Tarifa</dt><dd class="fs-numeric">{{ c.dailyRate | penCurrency }} por día</dd>
          <dt>Monto total</dt><dd class="fs-numeric strong">{{ c.totalAmount | penCurrency }}</dd>
          <dt>Facturación</dt><dd>{{ frequencyLabels[c.billingFrequency] }}</dd>
          @if (c.mileageLimitKm) {
            <dt>Kilometraje</dt><dd>{{ c.mileageLimitKm }} km incluidos</dd>
          }
          @if (c.balanceDue > 0) {
            <dt>Saldo pendiente</dt><dd class="fs-numeric due">{{ c.balanceDue | penCurrency }}</dd>
          }
          @if (c.cancellationReason) {
            <dt>Motivo</dt><dd>{{ c.cancellationReason }}</dd>
          }
        </dl>
        @if (slas().length) {
          <section class="sla" aria-label="Niveles de servicio">
            <h3>Niveles de servicio garantizados</h3>
            <ul>
              @for (s of slas(); track s.id) {
                <li>
                  <span>{{ s.metric.name }} <strong class="fs-numeric">{{ threshold(s) }}</strong></span>
                  @if (s.lastMeasurement; as m) {
                    <span class="measured fs-numeric" [class.breach]="!m.compliant">
                      Último periodo: {{ measure(m.measuredValue, s.metric.unit) }}
                    </span>
                  }
                </li>
              }
            </ul>
          </section>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (c.status === 'PENDIENTE') {
          <button mat-button type="button" class="cancel" (click)="cancel(c.id, c.contractNumber)">Cancelar solicitud</button>
        }
        <button mat-stroked-button type="button" (click)="download(c.id, c.contractNumber)" [disabled]="downloading()">
          <mat-icon>download</mat-icon>Descargar PDF
        </button>
        <button mat-flat-button type="button" mat-dialog-close>Cerrar</button>
      </mat-dialog-actions>
    }
    @if (loadError()) {
      <mat-dialog-content><p class="note danger">{{ loadError() }}</p></mat-dialog-content>
    }
  `,
  styles: `
    .plate { color: var(--fs-text-muted); font-size: var(--fs-text-md); letter-spacing: 0.04em; }
    .status { display: flex; align-items: center; gap: var(--fs-space-3); margin-bottom: var(--fs-space-3); }
    .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .note { margin: 0 0 var(--fs-space-3); padding: var(--fs-space-3); border-radius: var(--fs-radius-sm);
      background: var(--fs-info-soft); font-size: var(--fs-text-sm); }
    .note.danger { background: var(--fs-danger-soft); color: var(--fs-danger); }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: var(--fs-space-2) var(--fs-space-4); margin: 0; font-size: var(--fs-text-sm); }
    dt { color: var(--fs-text-muted); }
    dd { margin: 0; }
    .strong { font-weight: 600; }
    .due { color: var(--fs-danger); font-weight: 600; }
    .cancel { color: var(--fs-danger); margin-right: auto; }
    .sla { margin-top: var(--fs-space-4); padding-top: var(--fs-space-3); border-top: 1px solid var(--fs-border); }
    .sla h3 { margin: 0 0 var(--fs-space-2); font-size: var(--fs-text-sm); font-weight: 600; }
    .sla ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--fs-space-2); font-size: var(--fs-text-sm); }
    .sla li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--fs-space-1) var(--fs-space-3); }
    .measured { color: var(--fs-success); }
    .measured.breach { color: var(--fs-danger); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractModal {
  private readonly contracts = inject(ContractService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<ContractModal, boolean>);
  private readonly notifications = inject(NotificationService);
  private readonly slaService = inject(SlaService);
  private readonly id = inject<{ id: string }>(MAT_DIALOG_DATA).id;

  protected readonly frequencyLabels = BILLING_FREQUENCY_LABELS;
  protected readonly badge = contractBadgeStatus;
  protected readonly label = contractStatusLabel;
  protected readonly downloading = signal(false);
  protected readonly contract = rxResource({ stream: () => this.contracts.get(this.id) });
  /** Resumen de SLA del contrato (PRD-07 §10); si falla no bloquea el modal. */
  private readonly slaResource = rxResource({ stream: () => this.slaService.forContract(this.id) });
  protected readonly slas = computed(() => (this.slaResource.hasValue() ? this.slaResource.value().filter((s) => s.active) : []));
  protected readonly loadError = computed(() => {
    const error = this.contract.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected threshold(s: ContractSla): string {
    return formatThreshold(s.metric.operatorSymbol, s.thresholdValue, s.metric.unit);
  }

  protected measure(value: number, unit: string): string {
    return formatMeasure(value, unit);
  }

  protected download(id: string, number: string): void {
    this.downloading.set(true);
    this.contracts.pdf(id).subscribe({
      next: (blob) => {
        saveBlob(blob, `contrato-${number}.pdf`);
        this.downloading.set(false);
      },
      error: (error: ApiError) => {
        this.downloading.set(false);
        this.notifications.error(error.detail);
      },
    });
  }

  protected cancel(id: string, number: string): void {
    const data: SimpleFormDialogData = {
      title: 'Cancelar solicitud',
      submitLabel: 'Cancelar solicitud',
      fields: [{ key: 'reason', label: 'Motivo', required: true, maxLength: 255, hint: number }],
      save: (values) => this.contracts.cancel(id, values['reason'].trim()),
    };
    this.dialog
      .open(SimpleFormDialog, { data, width: '440px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success('Solicitud cancelada');
        this.dialogRef.close(true);
      });
  }
}
