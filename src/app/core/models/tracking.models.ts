import { VehicleStatus } from './fleet.models';

/** Contratos del monitoreo GPS (PRD-04). Espejo de `TrackingResponses`. */

export interface VehiclePosition {
  vehicleId: string;
  plate: string;
  brandName: string;
  modelName: string;
  categoryId: string;
  categoryName: string;
  status: VehicleStatus;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
  recordedAt: string | null;
  contractId: string | null;
  contractNumber: string | null;
  clientName: string | null;
}

export interface RoutePoint {
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  headingDeg: number | null;
  recordedAt: string;
}

export interface VehicleRoute {
  vehicleId: string;
  plate: string;
  from: string;
  to: string;
  totalPoints: number;
  sampled: boolean;
  points: RoutePoint[];
}

/** `/topic/fleet.positions` (PRD-04 §9.2). */
export interface VehiclePositionMessage {
  type: 'VEHICLE_POSITION';
  vehicleId: string;
  plate: string;
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  headingDeg: number | null;
  status: VehicleStatus;
  recordedAt: string;
  occurredAt: string;
}

/** `/topic/fleet.status` (PRD-04 §9.2). */
export interface VehicleStatusMessage {
  type: 'VEHICLE_STATUS_CHANGED';
  vehicleId: string;
  plate: string;
  previousStatus: VehicleStatus | null;
  newStatus: VehicleStatus;
  reason: string | null;
  occurredAt: string;
}

/** Sin reporte hace más de 10 min → "Sin señal" (HU-04-03). */
export const SIGNAL_LOST_MS = 10 * 60 * 1000;

export function isSignalLost(recordedAt: string | null, now: number): boolean {
  return !recordedAt || now - new Date(recordedAt).getTime() > SIGNAL_LOST_MS;
}

/** Aplica una posición en vivo solo si es más reciente que la conocida. */
export function applyPosition(current: VehiclePosition, message: VehiclePositionMessage): VehiclePosition {
  if (current.recordedAt && new Date(message.recordedAt) <= new Date(current.recordedAt)) {
    return current;
  }
  return {
    ...current,
    latitude: message.latitude,
    longitude: message.longitude,
    speedKmh: message.speedKmh,
    headingDeg: message.headingDeg,
    status: message.status,
    recordedAt: message.recordedAt,
  };
}
