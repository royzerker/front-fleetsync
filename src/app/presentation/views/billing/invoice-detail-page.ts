import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, filter } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { PAYMENT_METHOD_LABELS, Payment } from '../../../core/models/billing.models';
import { CHARGE_TYPE_LABELS } from '../../../core/models/contract.models';
import { BillingService } from '../../../core/services/billing.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SimpleFormDialog, SimpleFormDialogData } from '../../../shared/components/simple-form-dialog/simple-form-dialog';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/**
 * Detalle de factura: cabecera, líneas, pagos (anulados tachados) y acciones
 * (PRD-08 HU-08-08). En el portal se usa en modo lectura (HU-08-10).
 */
@Component({
  selector: 'fs-invoice-detail-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  templateUrl: './invoice-detail-page.html',
  styleUrls: ['./billing-shared.scss', './invoice-detail-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceDetailPage {
  private readonly billing = inject(BillingService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  readonly id = input.required<string>();

  /** Portal del cliente: sin acciones y con enlaces a sus vistas. */
  protected readonly portal = inject(ActivatedRoute).snapshot.data['portal'] === true;
  protected readonly backLink = this.portal ? '/portal/facturas' : '/facturacion/facturas';
  protected readonly typeLabels: Record<string, string> = CHARGE_TYPE_LABELS;
  protected readonly methodLabels: Record<string, string> = PAYMENT_METHOD_LABELS;
  protected readonly itemColumns = ['description', 'quantity', 'unitPrice', 'lineTotal'];
  protected readonly paymentColumns = this.portal
    ? ['receiptNumber', 'paymentDate', 'method', 'amount', 'status']
    : ['receiptNumber', 'paymentDate', 'method', 'registeredBy', 'amount', 'status', 'actions'];
  private readonly tick = signal(0);

  protected readonly invoice = rxResource({
    params: () => ({ id: this.id(), tick: this.tick() }),
    stream: ({ params }) => this.billing.invoice(params.id),
  });

  protected readonly loadError = computed(() => {
    const error = this.invoice.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected voidInvoice(): void {
    const invoice = this.invoice.value()!;
    this.askReason('Anular factura', `${invoice.invoiceNumber} · ${invoice.clientName}`, (reason) =>
      this.billing.voidInvoice(invoice.id, reason), 'Factura anulada');
  }

  protected voidPayment(payment: Payment): void {
    this.askReason('Anular pago', `${payment.receiptNumber} · ${payment.amount.toFixed(2)}`, (reason) =>
      this.billing.voidPayment(payment.id, reason), `Pago ${payment.receiptNumber} anulado`);
  }

  private askReason(title: string, hint: string, save: (reason: string) => Observable<unknown>, success: string): void {
    const data: SimpleFormDialogData = {
      title,
      submitLabel: 'Anular',
      fields: [{ key: 'reason', label: 'Motivo', required: true, maxLength: 255, hint }],
      save: (values) => save(values['reason'].trim()),
    };
    this.dialog
      .open(SimpleFormDialog, { data, width: '480px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success(success);
        this.tick.update((t) => t + 1);
      });
  }
}
