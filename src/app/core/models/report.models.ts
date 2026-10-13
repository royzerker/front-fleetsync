import { Alert } from './alert.models';
import { PaymentMethod } from './billing.models';

/** Contratos del dashboard y reportes (PRD-10). Espejo de `DashboardResponses` / `ReportResponses`. */

export type PeriodType = 'DIARIO' | 'SEMANAL' | 'MENSUAL' | 'ANUAL';
export type ReportKind = 'occupancy' | 'revenue' | 'delinquent-clients';

export const GROUP_BY_LABELS: Record<Exclude<PeriodType, 'ANUAL'>, string> = {
  DIARIO: 'Por día',
  SEMANAL: 'Por semana',
  MENSUAL: 'Por mes',
};

export interface MonthAmount {
  /** yyyy-MM */
  period: string;
  amount: number;
}

/** Cada tarjeta llega en null si el usuario no tiene permiso sobre su módulo. */
export interface Dashboard {
  fleetTotal: number | null;
  fleetByStatus: Record<string, number> | null;
  occupancyRatePct: number | null;
  revenueThisMonth: number | null;
  revenuePreviousMonthToDate: number | null;
  contractsExpiringSoon: number | null;
  maintenanceUpcoming: number | null;
  delinquentClients: number | null;
  overdueBalance: number | null;
  pendingRequests: number | null;
  recentAlerts: Alert[] | null;
  revenueLast6Months: MonthAmount[] | null;
  generatedAt: string;
}

/** Aviso en `/topic/dashboard.kpis`. */
export interface KpisChangedMessage {
  type: 'KPIS_CHANGED';
  reason: string;
  occurredAt: string;
}

export interface SeriesPoint {
  periodStart: string;
  periodEnd: string;
  value: number;
}

export interface CategoryOccupancyRow {
  category: string;
  total: number;
  rented: number;
  occupancyPct: number;
}

export interface OccupancyReport {
  from: string;
  to: string;
  groupBy: PeriodType;
  series: SeriesPoint[];
  average: number | null;
  max: number | null;
  min: number | null;
  currentOccupancyPct: number;
  byCategory: CategoryOccupancyRow[];
}

export interface RevenuePoint {
  periodStart: string;
  periodEnd: string;
  collected: number;
  billed: number;
}

export interface RevenueReport {
  from: string;
  to: string;
  groupBy: PeriodType;
  series: RevenuePoint[];
  totalCollected: number;
  totalBilled: number;
  byMethod: { method: PaymentMethod; amount: number }[];
  byCategory: { category: string; amount: number }[];
}

export interface AgingBuckets {
  days1To30: number;
  days31To60: number;
  days61To90: number;
  over90: number;
}

export interface DelinquentClientRow {
  clientId: string;
  clientName: string;
  document: string;
  phone: string | null;
  overdueBalance: number;
  overdueInvoices: number;
  maxDaysOverdue: number;
  aging: AgingBuckets;
}

export interface DelinquentClientsReport {
  asOf: string;
  clients: DelinquentClientRow[];
  totalOverdue: number;
  totals: AgingBuckets;
}

export interface ReportRange {
  from: string;
  to: string;
  groupBy: PeriodType;
}

/** Variación porcentual frente al periodo anterior; null si no hay base. */
export function variationPct(current: number, previous: number): number | null {
  if (!previous) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
