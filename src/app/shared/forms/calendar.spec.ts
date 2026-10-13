import { monthGrid } from './calendar';

describe('monthGrid', () => {
  it('octubre 2026 empieza el jueves 1 y cubre 5 semanas de lunes a domingo', () => {
    const grid = monthGrid(2026, 9, new Date(2026, 9, 8));
    expect(grid.length).toBe(5);
    expect(grid[0][0].iso).toBe('2026-09-28');
    expect(grid[0][3].iso).toBe('2026-10-01');
    expect(grid[0][0].inMonth).toBe(false);
    expect(grid.flat().find((d) => d.today)?.iso).toBe('2026-10-08');
    expect(grid[4][6].iso).toBe('2026-11-01');
  });
});
