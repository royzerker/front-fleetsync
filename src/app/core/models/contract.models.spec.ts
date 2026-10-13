import { contractBadgeStatus, contractStatusLabel } from './contract.models';

describe('contract.models', () => {
  it('un PENDIENTE se muestra "En revisión" o "Por recoger" según su aprobación (RN-06-12)', () => {
    expect(contractStatusLabel({ status: 'PENDIENTE', approved: false })).toBe('En revisión');
    expect(contractStatusLabel({ status: 'PENDIENTE', approved: true })).toBe('Por recoger');
    expect(contractBadgeStatus({ status: 'PENDIENTE', approved: true })).toBe('POR_RECOGER');
    expect(contractStatusLabel({ status: 'VENCIDO', approved: true })).toBe('Vencido');
    expect(contractBadgeStatus({ status: 'ACTIVO', approved: true })).toBe('ACTIVO');
  });
});
