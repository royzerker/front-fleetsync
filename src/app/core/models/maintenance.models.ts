import { PageQuery } from './api.models';
import { VehicleStatus } from './fleet.models';

/** Contratos de mantenimiento (PRD-05). Espejo de `MaintenanceResponses` / `MaintenanceRequests`. */

export type MaintenanceType = 'PREVENTIVO' | 'CORRECTIVO' | 'INSPECCION';
export type MaintenanceStatus = 'PROGRAMADO' | 'EN_PROCESO' | 'COMPLETADO' | 'CANCELADO';

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  PREVENTIVO: 'Preventivo',
  CORRECTIVO: 'Correctivo',
  INSPECCION: 'Inspección',
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  PROGRAMADO: 'Programado',
  EN_PROCESO: 'En proceso',
  COMPLETADO: 'Completado',
  CANCELADO: 'Cancelado',
};

export interface Maintenance {
  id: string;
  vehicleId: string;
  plate: string;
  vehicleName: string;
  vehicleStatus: VehicleStatus;
  maintenanceType: MaintenanceType;
  status: MaintenanceStatus;
  scheduledDate: string;
  startedAt: string | null;
  completedAt: string | null;
  mileageKm: number | null;
  nextServiceKm: number | null;
  workshopName: string | null;
  cost: number | null;
  description: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface VehicleMaintenanceHistory {
  vehicleId: string;
  totalCost: number;
  completedCount: number;
  records: Maintenance[];
}

export interface MaintenanceSaveRequest {
  vehicleId: string;
  maintenanceType: MaintenanceType;
  scheduledDate: string;
  workshopName: string | null;
  description: string | null;
  nextServiceKm: number | null;
  confirmOverlap: boolean;
}

export interface MaintenanceCompleteRequest {
  cost: number | null;
  mileageKm: number | null;
  nextServiceKm: number | null;
  notes: string | null;
  outOfService: boolean;
  outOfServiceReason: string | null;
}

export interface MaintenanceQuery extends PageQuery {
  vehicleId?: string | null;
  status?: MaintenanceStatus | null;
  type?: MaintenanceType | null;
  from?: string | null;
  to?: string | null;
}
