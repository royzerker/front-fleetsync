import { PageQuery } from './api.models';
import { ContractStatus } from './client.models';

/** Contratos de la API de alquileres (PRD-06). Espejo de `ContractResponses` / `ContractRequests`. */

export type BillingFrequency = 'UNICA' | 'SEMANAL' | 'QUINCENAL' | 'MENSUAL';
export type InspectionType = 'ENTREGA' | 'DEVOLUCION';
export type ChargeType = 'ALQUILER' | 'KILOMETRAJE_EXTRA' | 'COMBUSTIBLE' | 'DANIO' | 'PENALIDAD' | 'DESCUENTO' | 'OTRO';

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  PENDIENTE: 'Pendiente',
  ACTIVO: 'Activo',
  VENCIDO: 'Vencido',
  COMPLETADO: 'Completado',
  CANCELADO: 'Cancelado',
};

export const BILLING_FREQUENCY_LABELS: Record<BillingFrequency, string> = {
  UNICA: 'Pago único',
  SEMANAL: 'Semanal',
  QUINCENAL: 'Quincenal',
  MENSUAL: 'Mensual',
};

export const CHARGE_TYPE_LABELS: Record<ChargeType, string> = {
  ALQUILER: 'Alquiler',
  KILOMETRAJE_EXTRA: 'Kilometraje extra',
  COMBUSTIBLE: 'Combustible',
  DANIO: 'Daños',
  PENALIDAD: 'Penalidad',
  DESCUENTO: 'Descuento',
  OTRO: 'Otro',
};

export interface ContractSummary {
  id: string;
  contractNumber: string;
  vehicleId: string;
  vehicleName: string;
  plate: string;
  clientId: string;
  clientName: string;
  startDate: string;
  endDate: string;
  status: ContractStatus;
  approved: boolean;
  totalAmount: number;
  balanceDue: number;
}

export interface Inspection {
  id: string;
  inspectionType: InspectionType;
  mileageKm: number;
  fuelLevelPct: number;
  exteriorCondition: string | null;
  interiorCondition: string | null;
  damagesFound: boolean;
  damagesDescription: string | null;
  inspectedByName: string | null;
  inspectedAt: string;
}

export interface Contract {
  id: string;
  contractNumber: string;
  status: ContractStatus;
  approved: boolean;
  clientId: string;
  clientName: string;
  clientDocument: string;
  vehicleId: string;
  vehicleName: string;
  plate: string;
  startDate: string;
  endDate: string;
  actualReturnDate: string | null;
  days: number;
  daysRemaining: number | null;
  dailyRate: number;
  totalAmount: number;
  depositAmount: number;
  billingFrequency: BillingFrequency;
  mileageLimitKm: number | null;
  extraKmRate: number | null;
  createdByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  notes: string | null;
  invoicedAmount: number;
  balanceDue: number;
  inspections: Inspection[];
  version: number;
  createdAt: string;
}

export interface ContractQuote {
  vehicleId: string;
  startDate: string;
  endDate: string;
  days: number;
  dailyRate: number;
  totalAmount: number;
  billingFrequency: BillingFrequency;
}

export interface ContractConditions {
  billingFrequency?: BillingFrequency | null;
  depositAmount?: number | null;
  mileageLimitKm?: number | null;
  extraKmRate?: number | null;
}

export interface DeliveryRequest {
  mileageKm: number;
  fuelLevelPct: number;
  exteriorCondition: string | null;
  interiorCondition: string | null;
  damagesFound: boolean;
  damagesDescription: string | null;
}

export interface ReturnRequest extends DeliveryRequest {
  fuelCharge: number | null;
  damageCharge: number | null;
  actualReturnDate: string | null;
  sendToMaintenance: boolean;
}

export interface ChargeLine {
  type: ChargeType;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface ReturnPreview {
  kmDriven: number;
  mileageLimitKm: number | null;
  lateDays: number;
  charges: ChargeLine[];
  totalCharges: number;
}

export interface NextPayment {
  invoiceId: string;
  invoiceNumber: string;
  balanceDue: number;
  dueDate: string;
  overdue: boolean;
}

export interface ClientDashboard {
  activeVehicles: number;
  openContracts: number;
  pendingRequests: number;
  nextPayment: NextPayment | null;
  currentContracts: ContractSummary[];
}

export interface ContractQuery extends PageQuery {
  q?: string | null;
  status?: ContractStatus | null;
  clientId?: string | null;
  vehicleId?: string | null;
  from?: string | null;
  to?: string | null;
  pendingApproval?: boolean | null;
}

/** Etiqueta del estado tal como la ve el usuario: un PENDIENTE puede estar en revisión o por recoger (RN-06-12). */
export function contractStatusLabel(contract: Pick<ContractSummary, 'status' | 'approved'>): string {
  if (contract.status === 'PENDIENTE') {
    return contract.approved ? 'Por recoger' : 'En revisión';
  }
  return CONTRACT_STATUS_LABELS[contract.status];
}

/** Clave para `fs-status-badge` (los pendientes se distinguen por aprobación). */
export function contractBadgeStatus(contract: Pick<ContractSummary, 'status' | 'approved'>): string {
  if (contract.status === 'PENDIENTE') {
    return contract.approved ? 'POR_RECOGER' : 'EN_REVISION';
  }
  return contract.status;
}
