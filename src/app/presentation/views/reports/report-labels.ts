import { PeriodType } from '../../../core/models/report.models';

/** Abreviaturas fijas (es-PE usa "set"); Intl varía entre navegadores ("sept.", "07-set"). */
export const MONTH_ABBR = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

/** Etiqueta corta del eje x: "07 oct" (día y semana) o "Oct 26" (mes). */
export function periodLabel(isoStart: string, groupBy: PeriodType): string {
  const [y, m, d] = isoStart.split('-').map(Number);
  const month = MONTH_ABBR[m - 1];
  if (groupBy === 'MENSUAL' || groupBy === 'ANUAL') {
    return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${String(y).slice(2)}`;
  }
  return `${String(d).padStart(2, '0')} ${month}`;
}
