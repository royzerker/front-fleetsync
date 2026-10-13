import { TestBed } from '@angular/core/testing';
import { FsDateAdapter } from './date-adapter';
import { fromIsoDate, toIsoDate } from './dates';

describe('dates', () => {
  it('toIsoDate usa la fecha local, sin desplazar por zona horaria', () => {
    expect(toIsoDate(new Date(2026, 9, 8, 23, 30))).toBe('2026-10-08');
    expect(toIsoDate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });

  it('toIsoDate acepta strings y vacíos', () => {
    expect(toIsoDate('2026-10-08T15:00:00Z')).toBe('2026-10-08');
    expect(toIsoDate(null)).toBeNull();
  });

  it('fromIsoDate y toIsoDate son inversas', () => {
    const date = fromIsoDate('2029-05-10');
    expect(date?.getFullYear()).toBe(2029);
    expect(date?.getMonth()).toBe(4);
    expect(toIsoDate(date)).toBe('2029-05-10');
    expect(fromIsoDate(null)).toBeNull();
  });

  it('FsDateAdapter interpreta dd/mm/aaaa y rechaza fechas imposibles', () => {
    const adapter = TestBed.runInInjectionContext(() => new FsDateAdapter());
    expect(toIsoDate(adapter.parse('31/12/2028'))).toBe('2028-12-31');
    expect(toIsoDate(adapter.parse('5-3-27'))).toBe('2027-03-05');
    expect(adapter.isValid(adapter.parse('31/02/2028') as Date)).toBe(false);
    expect(adapter.parse('')).toBeNull();
  });
});
