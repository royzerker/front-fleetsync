import { PageQuery } from './api.models';

/** Contratos de SLA (PRD-07). Espejo de `SlaResponses` / `SlaRequests`. */

export type MeasurementPeriod = 'DIARIO' | 'SEMANAL' | 'MENSUAL' | 'CONTRATO';
export type ComparisonOperator = 'GTE' | 'LTE' | 'GT' | 'LT' | 'EQ';
export type PenaltyStatus = 'NO_APLICA' | 'PENDIENTE' | 'APLICADA';

export const MEASUREMENT_PERIOD_LABELS: Record<MeasurementPeriod, string> = {
  DIARIO: 'Diario',
  SEMANAL: 'Semanal (lun–dom)',
  MENSUAL: 'Mensual',
  CONTRATO: 'Todo el contrato',
};

export const PENALTY_STATUS_LABELS: Record<PenaltyStatus, string> = {
  NO_APLICA: 'Sin penalidad',
  PENDIENTE: 'Por descontar',
  APLICADA: 'Descontada',
};

/** Símbolo legible del operador (≥ en lugar de >=). */
export const OPERATOR_SYMBOLS: Record<string, string> = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=' };

export interface SlaMetric {
  id: string;
  code: string;
  name: string;
  description: string | null;
  unit: string;
  comparisonOperator: ComparisonOperator;
  operatorSymbol: string;
  /** La mide el job; si es false se registra a mano. */
  automatic: boolean;
}

export interface ComplianceRecord {
  id: string;
  contractSlaId: string;
  contractId: string;
  contractNumber: string;
  clientId: string;
  clientName: string;
  vehiclePlate: string;
  metricCode: string;
  metricName: string;
  unit: string;
  operatorSymbol: string;
  thresholdValue: number;
  periodStart: string;
  periodEnd: string;
  measuredValue: number;
  compliant: boolean;
  notes: string | null;
  manual: boolean;
  measuredAt: string;
  penaltyAmount: number | null;
  penaltyStatus: PenaltyStatus;
  penaltyInvoiceId: string | null;
  penaltyInvoiceNumber: string | null;
}

export interface ContractSla {
  id: string;
  contractId: string;
  metric: SlaMetric;
  thresholdValue: number;
  measurementPeriod: MeasurementPeriod;
  penaltyPct: number;
  active: boolean;
  measurementCount: number;
  compliantCount: number;
  lastMeasurement: ComplianceRecord | null;
  createdAt: string;
}

export interface ComplianceSummary {
  total: number;
  compliant: number;
  nonCompliant: number;
  complianceRate: number | null;
  pendingPenalties: number;
  appliedPenalties: number;
}

export interface ContractSlaCreateRequest {
  slaMetricId: string;
  thresholdValue: number;
  measurementPeriod: MeasurementPeriod;
  penaltyPct: number;
}

export type ContractSlaUpdateRequest = Omit<ContractSlaCreateRequest, 'slaMetricId'>;

export interface ComplianceRecordCreateRequest {
  periodStart: string;
  periodEnd: string;
  measuredValue: number;
  notes: string | null;
}

export interface ComplianceFilter {
  compliant?: boolean | null;
  metricCode?: string | null;
  clientId?: string | null;
  contractId?: string | null;
  from?: string | null;
  to?: string | null;
}

export type ComplianceQuery = ComplianceFilter & PageQuery;

/** "≥ 95 %" o "≤ 24 horas". */
export function formatThreshold(symbol: string, value: number, unit: string): string {
  return `${OPERATOR_SYMBOLS[symbol] ?? symbol} ${formatMeasure(value, unit)}`;
}

/** "96.67 %" o "30 horas". */
export function formatMeasure(value: number, unit: string): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return unit === '%' ? `${text} %` : `${text} ${unit}`;
}

/**
 * Periodo sugerido para una medición manual: el último periodo cerrado según la
 * frecuencia del SLA (RN-07-01), recortado al rango del contrato. Fechas ISO.
 */
export function defaultPeriod(period: MeasurementPeriod, min: string, max: string): { start: string; end: string } {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [y, m, d] = max.split('-').map(Number);
  const last = new Date(y, m - 1, d);
  let start: Date;
  let end: Date;
  switch (period) {
    case 'DIARIO':
      start = end = new Date(y, m - 1, d - 1);
      break;
    case 'SEMANAL': {
      // Domingo de la semana anterior a la de max: la semana en curso aún no cierra.
      end = new Date(y, m - 1, d - (last.getDay() === 0 ? 7 : last.getDay()));
      start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
      break;
    }
    case 'MENSUAL':
      start = new Date(y, m - 2, 1);
      end = new Date(y, m - 1, 0);
      break;
    default:
      return { start: min, end: max };
  }
  const clip = (value: string) => (value < min ? min : value > max ? max : value);
  return { start: clip(iso(start)), end: clip(iso(end)) };
}

/** Evalúa como el backend (RN-07-02); solo para la vista previa del diálogo. */
export function evaluate(symbol: string, measured: number, threshold: number): boolean {
  switch (symbol) {
    case '>=': return measured >= threshold;
    case '<=': return measured <= threshold;
    case '>': return measured > threshold;
    case '<': return measured < threshold;
    default: return measured === threshold;
  }
}
