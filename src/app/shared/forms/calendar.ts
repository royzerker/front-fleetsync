import { toIsoDate } from './dates';

/** Día de una grilla mensual. */
export interface CalendarDay {
  date: Date;
  iso: string;
  inMonth: boolean;
  today: boolean;
}

/**
 * Semanas (lunes a domingo) que cubren el mes indicado, con días de relleno del
 * mes anterior y siguiente. {@code month} es 0-11 como en {@link Date}.
 */
export function monthGrid(year: number, month: number, today = new Date()): CalendarDay[][] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // lunes = 0
  const start = new Date(year, month, 1 - offset);
  const last = new Date(year, month + 1, 0);
  const totalDays = offset + last.getDate();
  const weeks = Math.ceil(totalDays / 7);
  const todayIso = toIsoDate(today);
  const grid: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const iso = toIsoDate(date)!;
      week.push({ date, iso, inMonth: date.getMonth() === month, today: iso === todayIso });
    }
    grid.push(week);
  }
  return grid;
}
