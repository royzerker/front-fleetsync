/** Contratos de PRD-03 (flota). Espejo de los DTOs del backend. */

export type VehicleStatus = 'DISPONIBLE' | 'ALQUILADO' | 'MANTENIMIENTO' | 'FUERA_DE_SERVICIO';
export type FuelType = 'GASOLINA' | 'DIESEL' | 'GLP' | 'GNV' | 'HIBRIDO' | 'ELECTRICO';
export type Transmission = 'MANUAL' | 'AUTOMATICA';
export type DocumentAlert = 'OK' | 'EXPIRING' | 'EXPIRED';

export interface ModelSummary {
  id: string;
  name: string;
}

export interface Brand {
  id: string;
  name: string;
  models: ModelSummary[];
}

export interface VehicleModel {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
}

export interface VehicleCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface VehicleSummary {
  id: string;
  plate: string;
  brandName: string;
  modelName: string;
  manufactureYear: number;
  categoryName: string;
  status: VehicleStatus;
  dailyRate: number;
  mileageKm: number;
  active: boolean;
  nextDocumentExpiry: string | null;
  documentAlert: DocumentAlert;
  primaryImageUrl: string | null;
}

export interface VehicleImage {
  id: string;
  url: string;
  primary: boolean;
  sortOrder: number;
}

export interface Vehicle {
  id: string;
  plate: string;
  vin: string | null;
  brandId: string;
  brandName: string;
  modelId: string;
  modelName: string;
  categoryId: string;
  categoryName: string;
  manufactureYear: number;
  color: string | null;
  fuelType: FuelType;
  transmission: Transmission;
  seats: number;
  mileageKm: number;
  dailyRate: number;
  status: VehicleStatus;
  gpsDeviceId: string | null;
  currentLatitude: number | null;
  currentLongitude: number | null;
  lastLocationAt: string | null;
  insurancePolicy: string | null;
  insuranceExpiry: string | null;
  technicalReviewExpiry: string | null;
  soatExpiry: string | null;
  documentAlert: DocumentAlert;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  images: VehicleImage[];
}

/** Campos comunes de alta y edición. */
export interface VehicleData {
  modelId: string;
  categoryId: string;
  vin: string | null;
  manufactureYear: number;
  color: string | null;
  fuelType: FuelType;
  transmission: Transmission;
  seats: number;
  mileageKm: number;
  dailyRate: number;
  gpsDeviceId: string | null;
  insurancePolicy: string | null;
  insuranceExpiry: string | null;
  technicalReviewExpiry: string | null;
  soatExpiry: string | null;
}

export interface VehicleCreateRequest extends VehicleData {
  plate: string;
  initialStatus: VehicleStatus;
}

export interface VehicleUpdateRequest extends VehicleData {
  version: number;
}

export interface VehicleQuery {
  status?: VehicleStatus | null;
  categoryId?: string | null;
  brandId?: string | null;
  active?: boolean | null;
  q?: string | null;
  page: number;
  size: number;
  sort: string;
}

export interface VehicleStatusHistory {
  id: string;
  previousStatus: VehicleStatus | null;
  newStatus: VehicleStatus;
  reason: string | null;
  changedBy: string | null;
  changedAt: string;
}

export interface RentalCatalogItem {
  id: string;
  brandName: string;
  modelName: string;
  manufactureYear: number;
  categoryCode: string;
  categoryName: string;
  transmission: Transmission;
  fuelType: FuelType;
  seats: number;
  dailyRate: number;
  primaryImageUrl: string | null;
}

export interface RentalCatalogDetail extends Omit<RentalCatalogItem, 'primaryImageUrl'> {
  color: string | null;
  images: VehicleImage[];
}

export interface RentalCatalogQuery {
  categoryId?: string | null;
  transmission?: Transmission | null;
  minRate?: number | null;
  maxRate?: number | null;
  page: number;
  size: number;
  sort: string;
}

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  DISPONIBLE: 'Disponible',
  ALQUILADO: 'Alquilado',
  MANTENIMIENTO: 'Mantenimiento',
  FUERA_DE_SERVICIO: 'Fuera de servicio',
};

/** Estados que el personal puede asignar a mano (PRD-03 RN-03-04). */
export const MANUAL_STATUSES: VehicleStatus[] = ['DISPONIBLE', 'MANTENIMIENTO', 'FUERA_DE_SERVICIO'];

export const FUEL_LABELS: Record<FuelType, string> = {
  GASOLINA: 'Gasolina',
  DIESEL: 'Diésel',
  GLP: 'GLP',
  GNV: 'GNV',
  HIBRIDO: 'Híbrido',
  ELECTRICO: 'Eléctrico',
};

export const TRANSMISSION_LABELS: Record<Transmission, string> = {
  MANUAL: 'Manual',
  AUTOMATICA: 'Automática',
};

/** Placa peruana ABC-123 (PRD-03 RN-03-01). */
export const PLATE_PATTERN = /^[A-Z0-9]{3}-[0-9]{3}$/;
/** VIN de 17 caracteres sin I, O ni Q (RN-03-03). */
export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
