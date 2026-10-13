import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, of } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import {
  InvoiceSummary,
  METHODS_WITH_REFERENCE,
  PAYMENT_METHOD_LABELS,
  Payment,
  PaymentMethod,
} from '../../../core/models/billing.models';
import { ContractSummary } from '../../../core/models/contract.models';
import { BillingService } from '../../../core/services/billing.service';
import { ContractService } from '../../../core/services/contract.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { toIsoDate, fromIsoDate } from '../../../shared/forms/dates';
import { applyServerErrors, controlError } from '../../../shared/forms/form-errors';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/**
 * Registrar pago (Fig. 18, PRD-08 HU-08-06): contrato → factura con saldo →
 * monto prellenado con el saldo. Muestra el recibo generado al confirmar.
 */
@Component({
  selector: 'fs-payment-form-page',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    PageHeader,
    PenCurrencyPipe,
    LimaDatePipe,
  ],
  templateUrl: './payment-form-page.html',
  styleUrl: './payment-form-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentFormPage {
  private readonly billing = inject(BillingService);
  private readonly contracts = inject(ContractService);
  private readonly notifications = inject(NotificationService);

  protected readonly methodLabels = PAYMENT_METHOD_LABELS;
  protected readonly methods = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];
  protected readonly today = new Date();

  protected readonly search = signal('');
  protected readonly contract = signal<ContractSummary | null>(null);
  protected readonly invoice = signal<InvoiceSummary | null>(null);
  protected readonly receipt = signal<Payment | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  private readonly term = toSignal(toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()), { initialValue: '' });

  protected readonly contractResults = rxResource({
    params: () => ({ q: this.term().trim(), selected: !!this.contract() }),
    stream: ({ params }) =>
      params.selected || !params.q ? of(null) : this.contracts.list({ q: params.q, page: 0, size: 8, sort: 'startDate,desc' }),
  });

  protected readonly invoices = rxResource({
    params: () => ({ contractId: this.contract()?.id ?? null, tick: this.receipt() }),
    stream: ({ params }) => (params.contractId ? this.contracts.invoices(params.contractId) : of([] as InvoiceSummary[])),
  });
  protected readonly payable = computed(() =>
    (this.invoices.value() ?? []).filter((i) => i.status !== 'ANULADA' && i.balanceDue > 0),
  );

  protected readonly form = inject(FormBuilder).group({
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    paymentMethod: ['EFECTIVO' as PaymentMethod, Validators.required],
    paymentDate: [new Date() as Date | null, Validators.required],
    operationReference: [''],
    notes: [''],
  });

  private readonly method = toSignal(this.form.controls.paymentMethod.valueChanges, { initialValue: 'EFECTIVO' as PaymentMethod });
  protected readonly needsReference = computed(() => !!this.method() && METHODS_WITH_REFERENCE.includes(this.method()!));

  constructor() {
    // Desde el detalle de una factura llega preseleccionada (?factura=<id>).
    const invoiceId = inject(ActivatedRoute).snapshot.queryParamMap.get('factura');
    if (invoiceId) {
      this.billing.invoice(invoiceId).subscribe((invoice) => {
        this.contract.set({
          id: invoice.contractId,
          contractNumber: invoice.contractNumber,
          clientName: invoice.clientName,
        } as ContractSummary);
        this.selectInvoice({ ...invoice } as unknown as InvoiceSummary);
      });
    }
    this.form.controls.paymentMethod.valueChanges.pipe(takeUntilDestroyed()).subscribe((method) => {
      const reference = this.form.controls.operationReference;
      reference.setValidators(method && METHODS_WITH_REFERENCE.includes(method) ? [Validators.required, Validators.maxLength(50)] : [Validators.maxLength(50)]);
      reference.updateValueAndValidity();
    });
  }

  protected selectContract(contract: ContractSummary): void {
    this.contract.set(contract);
    this.invoice.set(null);
    this.receipt.set(null);
  }

  protected changeContract(): void {
    this.contract.set(null);
    this.invoice.set(null);
    this.receipt.set(null);
  }

  protected selectInvoice(invoice: InvoiceSummary): void {
    this.invoice.set(invoice);
    this.receipt.set(null);
    this.errorMessage.set('');
    this.form.reset({
      amount: invoice.balanceDue,
      paymentMethod: 'EFECTIVO',
      paymentDate: new Date(),
      operationReference: '',
      notes: '',
    });
  }

  protected issueDate(): Date | null {
    return fromIsoDate(this.invoice()?.issueDate);
  }

  protected error(name: keyof typeof this.form.controls, label?: string): string {
    const control = this.form.controls[name];
    if (control.hasError('min')) return 'El monto debe ser mayor a 0';
    return controlError(control, label);
  }

  protected submit(): void {
    const invoice = this.invoice();
    if (!invoice || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set('');
    this.billing
      .registerPayment({
        invoiceId: invoice.id,
        amount: Number(value.amount),
        paymentMethod: value.paymentMethod!,
        paymentDate: toIsoDate(value.paymentDate)!,
        operationReference: value.operationReference?.trim() || null,
        notes: value.notes?.trim() || null,
      })
      .subscribe({
        next: (payment) => {
          this.saving.set(false);
          this.receipt.set(payment);
          this.invoice.set(null);
          this.notifications.success(`Pago registrado: recibo ${payment.receiptNumber}`);
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          const unmatched = applyServerErrors(this.form, error);
          if (error.code === 'PAYMENT_EXCEEDS_BALANCE') {
            this.form.controls.amount.setErrors({ server: error.detail });
          } else if (error.code === 'OPERATION_REFERENCE_REQUIRED') {
            this.form.controls.operationReference.setErrors({ server: error.detail });
          } else if (error.code === 'INVALID_PAYMENT_DATE') {
            this.form.controls.paymentDate.setErrors({ server: error.detail });
          } else {
            this.errorMessage.set(unmatched[0] ?? error.detail);
          }
        },
      });
  }
}
