import { PageQuery } from './api.models';
import { InvoiceStatus } from './client.models';
import { ChargeType } from './contract.models';

/** Contratos de facturas y pagos (PRD-08). Espejo de `BillingResponses` / `BillingRequests`. */

export type InvoiceDocumentType = 'FACTURA' | 'BOLETA' | 'NOTA_CREDITO';
export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA' | 'YAPE' | 'PLIN' | 'DEPOSITO';
export type PaymentStatus = 'REGISTRADO' | 'ANULADO';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  PENDIENTE: 'Pendiente',
  PARCIAL: 'Parcial',
  PAGADA: 'Pagada',
  VENCIDA: 'Vencida',
  ANULADA: 'Anulada',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta',
  YAPE: 'Yape',
  PLIN: 'Plin',
  DEPOSITO: 'Depósito',
};

/** RN-08-08: medios que exigen número de operación. */
export const METHODS_WITH_REFERENCE: PaymentMethod[] = ['TRANSFERENCIA', 'DEPOSITO', 'YAPE', 'PLIN'];

export interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  documentType: InvoiceDocumentType;
  contractId: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysOverdue: number;
  status: InvoiceStatus;
}

export interface InvoiceItem {
  id: string;
  itemType: ChargeType;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  contractNumber: string;
  clientName: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  receiptNumber: string;
  operationReference: string | null;
  status: PaymentStatus;
  registeredByName: string;
  voidedReason: string | null;
  voidedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  documentType: InvoiceDocumentType;
  contractId: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  clientDocument: string;
  issueDate: string;
  dueDate: string;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysOverdue: number;
  status: InvoiceStatus;
  notes: string | null;
  items: InvoiceItem[];
  payments: Payment[];
  createdAt: string;
}

export interface InvoiceTotals {
  count: number;
  billed: number;
  collected: number;
  balance: number;
  overdueBalance: number;
}

export interface InvoiceQuery extends PageQuery {
  q?: string | null;
  status?: InvoiceStatus | null;
  clientId?: string | null;
  contractId?: string | null;
  from?: string | null;
  to?: string | null;
  withBalance?: boolean | null;
  overdueOnly?: boolean | null;
}

export interface PaymentQuery extends PageQuery {
  q?: string | null;
  status?: PaymentStatus | null;
  method?: PaymentMethod | null;
  invoiceId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface PaymentCreateRequest {
  invoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  operationReference: string | null;
  notes: string | null;
}
