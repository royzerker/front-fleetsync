import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { PAYMENT_METHOD_LABELS, PaymentMethod, PaymentStatus } from '../../../core/models/billing.models';
import { BillingService } from '../../../core/services/billing.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** Listado de pagos (PRD-08 HU-08-09). */
@Component({
  selector: 'fs-payments-page',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
    PenCurrencyPipe,
  ],
  template: `
    <fs-page-header title="Pagos" subtitle="Pagos registrados y anulados">
      <a mat-flat-button routerLink="/facturacion/pagos/nuevo" *fsHasPermission="'payment.create'">
        <mat-icon>add</mat-icon>Registrar pago
      </a>
    </fs-page-header>

    <div class="fs-toolbar">
      <mat-form-field class="fs-grow">
        <mat-label>Buscar</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [ngModel]="search()" (ngModelChange)="search.set($event); pageIndex.set(0)" placeholder="Recibo, contrato o cliente" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Medio</mat-label>
        <mat-select [ngModel]="method()" (ngModelChange)="method.set($event); pageIndex.set(0)">
          <mat-option value="">Todos</mat-option>
          @for (m of methods; track m) {
            <mat-option [value]="m">{{ methodLabels[m] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Estado</mat-label>
        <mat-select [ngModel]="status()" (ngModelChange)="status.set($event); pageIndex.set(0)">
          <mat-option value="">Todos</mat-option>
          <mat-option value="REGISTRADO">Registrados</mat-option>
          <mat-option value="ANULADO">Anulados</mat-option>
        </mat-select>
      </mat-form-field>
    </div>

    <div class="fs-table-wrapper fs-table-responsive">
      @if (result.isLoading()) {
        <mat-progress-bar mode="indeterminate" aria-label="Cargando pagos" />
      }
      <table mat-table [dataSource]="rows()">
        <ng-container matColumnDef="receiptNumber">
          <th mat-header-cell *matHeaderCellDef>Recibo</th>
          <td mat-cell *matCellDef="let p">
            <span class="number fs-numeric">{{ p.receiptNumber }}</span>
            <span class="sub">{{ p.clientName }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="paymentDate">
          <th mat-header-cell *matHeaderCellDef>Fecha</th>
          <td mat-cell *matCellDef="let p" class="fs-numeric nowrap">{{ p.paymentDate | limaDate }}</td>
        </ng-container>
        <ng-container matColumnDef="invoice">
          <th mat-header-cell *matHeaderCellDef>Factura</th>
          <td mat-cell *matCellDef="let p">
            <a class="link fs-numeric" [routerLink]="['/facturacion/facturas', p.invoiceId]">{{ p.invoiceNumber }}</a>
            <span class="sub fs-numeric">{{ p.contractNumber }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="method">
          <th mat-header-cell *matHeaderCellDef>Medio</th>
          <td mat-cell *matCellDef="let p">
            {{ methodLabels[p.paymentMethod] }}
            @if (p.operationReference) {
              <span class="sub fs-numeric">Op. {{ p.operationReference }}</span>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="registeredBy">
          <th mat-header-cell *matHeaderCellDef>Registró</th>
          <td mat-cell *matCellDef="let p">{{ p.registeredByName }}</td>
        </ng-container>
        <ng-container matColumnDef="amount">
          <th mat-header-cell *matHeaderCellDef class="num">Monto</th>
          <td mat-cell *matCellDef="let p" class="num fs-numeric strong"><span class="strike">{{ p.amount | penCurrency }}</span></td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let p"><fs-status-badge [status]="p.status" /></td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns; sticky: true"></tr>
        <tr mat-row *matRowDef="let row; columns: columns" [class.voided]="row.status === 'ANULADO'"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="empty" [attr.colspan]="columns.length">
            @if (loadError()) { {{ loadError() }} } @else if (!result.isLoading()) { No hay pagos que coincidan con los filtros. }
          </td>
        </tr>
      </table>
      <mat-paginator [length]="total()" [pageIndex]="pageIndex()" [pageSize]="pageSize()" [pageSizeOptions]="[10, 20, 50, 100]"
                     (page)="onPage($event)" aria-label="Paginación de pagos" />
    </div>
  `,
  styleUrls: ['./billing-shared.scss'],
  styles: `.link { color: var(--fs-primary); font-weight: 600; text-decoration: none; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsPage {
  private readonly billing = inject(BillingService);

  protected readonly methodLabels: Record<string, string> = PAYMENT_METHOD_LABELS;
  protected readonly methods = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];
  protected readonly columns = ['receiptNumber', 'paymentDate', 'invoice', 'method', 'registeredBy', 'amount', 'status'];

  protected readonly search = signal('');
  protected readonly method = signal<PaymentMethod | ''>('');
  protected readonly status = signal<PaymentStatus | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  private readonly term = toSignal(toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()), { initialValue: '' });

  protected readonly result = rxResource({
    params: () => ({
      q: this.term().trim() || null,
      method: this.method() || null,
      status: this.status() || null,
      page: this.pageIndex(),
      size: this.pageSize(),
      sort: 'paymentDate,desc',
    }),
    stream: ({ params }) => this.billing.payments(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }
}
