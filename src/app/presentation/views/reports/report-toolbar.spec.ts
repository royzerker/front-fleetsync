import { withAlpha } from '../../../shared/charts/fs-chart';
import { periodLabel } from './report-labels';
import { presetRange } from './report-toolbar';

describe('presetRange', () => {
  const today = new Date(2026, 9, 9);

  it('elige la agrupación que respeta el límite diario de 92 días (RN-10-04)', () => {
    expect(presetRange('last30', today)).toEqual({ from: '2026-09-10', to: '2026-10-09', groupBy: 'DIARIO' });
    expect(presetRange('month', today)).toEqual({ from: '2026-10-01', to: '2026-10-09', groupBy: 'DIARIO' });
    expect(presetRange('quarter', today)).toEqual({ from: '2026-08-01', to: '2026-10-09', groupBy: 'SEMANAL' });
    expect(presetRange('year', today)).toEqual({ from: '2026-01-01', to: '2026-10-09', groupBy: 'MENSUAL' });
  });
});

describe('etiquetas y colores de gráficos', () => {
  it('formatea el eje x según la agrupación', () => {
    expect(periodLabel('2026-09-07', 'DIARIO')).toBe('07 set');
    expect(periodLabel('2026-09-01', 'MENSUAL')).toBe('Set 26');
  });

  it('convierte un token hex a rgba para el canvas', () => {
    expect(withAlpha('#2563eb', 0.14)).toBe('rgba(37, 99, 235, 0.14)');
    expect(withAlpha('rgb(1,2,3)', 0.5)).toBe('rgb(1,2,3)');
  });
});
