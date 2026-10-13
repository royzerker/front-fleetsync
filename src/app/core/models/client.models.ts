import { DocumentType, PageQuery } from './api.models';

/** Contratos de la API de clientes (PRD-02). Espejo de `ClientResponses` / `ClientRequests`. */

export type ClientType = 'PERSONA' | 'EMPRESA';
export type ClientStatus = 'ACTIVO' | 'BLOQUEADO' | 'INACTIVO';
export type ClientPaymentStatus = 'AL_DIA' | 'MOROSO';
export type ContractStatus = 'PENDIENTE' | 'ACTIVO' | 'VENCIDO' | 'COMPLETADO' | 'CANCELADO';
export type InvoiceStatus = 'PENDIENTE' | 'PARCIAL' | 'PAGADA' | 'VENCIDA' | 'ANULADA';

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  ACTIVO: 'Activo',
  BLOQUEADO: 'Bloqueado',
  INACTIVO: 'Inactivo',
};

export const PAYMENT_STATUS_LABELS: Record<ClientPaymentStatus, string> = {
  AL_DIA: 'Al día',
  MOROSO: 'Moroso',
};

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  PERSONA: 'Persona',
  EMPRESA: 'Empresa',
};

export const DOCUMENT_TYPE_OPTIONS: { value: DocumentType; label: string }[] = [
  { value: 'DNI', label: 'DNI' },
  { value: 'RUC', label: 'RUC' },
  { value: 'CE', label: 'Carné de extranjería' },
  { value: 'PASAPORTE', label: 'Pasaporte' },
];

export interface ClientDelinquency {
  totalBalanceDue: number;
  overdueAmount: number;
  maxDaysOverdue: number;
  paymentStatus: ClientPaymentStatus;
}

export interface ClientSummary {
  id: string;
  clientType: ClientType;
  documentType: DocumentType;
  documentNumber: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: ClientStatus;
  paymentStatus: ClientPaymentStatus;
  overdueAmount: number;
  totalBalanceDue: number;
  maxDaysOverdue: number;
  hasAccount: boolean;
}

export interface Client {
  id: string;
  clientType: ClientType;
  documentType: DocumentType;
  documentNumber: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  driverLicenseNumber: string | null;
  driverLicenseExpiry: string | null;
  licenseValid: boolean;
  status: ClientStatus;
  notes: string | null;
  hasAccount: boolean;
  delinquency: ClientDelinquency;
  createdAt: string;
  updatedAt: string;
}

export interface ClientContractSummary {
  id: string;
  contractNumber: string;
  vehicleName: string;
  plate: string;
  startDate: string;
  endDate: string;
  status: ContractStatus;
  totalAmount: number;
}

export interface ClientInvoiceSummary {
  id: string;
  invoiceNumber: string;
  contractNumber: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysOverdue: number;
  status: InvoiceStatus;
}

export interface ClientProfile {
  id: string;
  clientType: ClientType;
  documentType: DocumentType;
  documentNumber: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  driverLicenseNumber: string | null;
  driverLicenseExpiry: string | null;
  profileComplete: boolean;
}

export interface ClientSaveRequest {
  documentType: DocumentType;
  documentNumber: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  driverLicenseNumber: string | null;
  driverLicenseExpiry: string | null;
  notes: string | null;
}

export interface ClientProfileUpdateRequest {
  phone: string | null;
  address: string | null;
  driverLicenseNumber: string | null;
  driverLicenseExpiry: string | null;
}

export interface ClientQuery extends PageQuery {
  q?: string | null;
  status?: ClientStatus | null;
  paymentStatus?: ClientPaymentStatus | null;
  clientType?: ClientType | null;
}
