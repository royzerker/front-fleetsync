import { Pipe, PipeTransform } from '@angular/core';

const TIME_ZONE = 'America/Lima';

const FORMATS: Record<'date' | 'datetime' | 'time', Intl.DateTimeFormatOptions> = {
  date: { day: '2-digit', month: '2-digit', year: 'numeric' },
  datetime: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' },
  time: { hour: '2-digit', minute: '2-digit' },
};

/**
 * Fechas en la zona horaria del negocio (CLAUDE.md §1.4). Acepta instantes ISO
 * (`2026-10-08T15:00:00Z`) y fechas sin hora (`2026-10-08`), que no se desplazan.
 */
@Pipe({ name: 'limaDate' })
export class LimaDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, format: 'date' | 'datetime' | 'time' = 'date'): string {
    if (!value) {
      return '—';
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split('-');
      return `${day}/${month}/${year}`;
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return new Intl.DateTimeFormat('es-PE', { ...FORMATS[format], timeZone: TIME_ZONE }).format(date);
  }
}
