import { VehiclePosition, VehiclePositionMessage, applyPosition, isSignalLost } from './tracking.models';

function position(overrides: Partial<VehiclePosition> = {}): VehiclePosition {
  return {
    vehicleId: 'v-1', plate: 'ABC-123', brandName: 'Toyota', modelName: 'Yaris', categoryId: 'c-1',
    categoryName: 'Hatchback', status: 'ALQUILADO', latitude: -12.04, longitude: -77.04, speedKmh: 30,
    headingDeg: 90, recordedAt: '2026-10-08T15:00:00Z', contractId: null, contractNumber: null, clientName: null,
    ...overrides,
  };
}

function message(recordedAt: string): VehiclePositionMessage {
  return {
    type: 'VEHICLE_POSITION', vehicleId: 'v-1', plate: 'ABC-123', latitude: -12.1, longitude: -77.1,
    speedKmh: 50, headingDeg: 180, status: 'ALQUILADO', recordedAt, occurredAt: recordedAt,
  };
}

describe('tracking.models', () => {
  it('applyPosition mueve el vehículo solo con lecturas más recientes', () => {
    const current = position();
    expect(applyPosition(current, message('2026-10-08T15:00:05Z')).latitude).toBe(-12.1);
    expect(applyPosition(current, message('2026-10-08T14:59:00Z'))).toBe(current);
  });

  it('isSignalLost marca "Sin señal" pasados 10 minutos', () => {
    const now = new Date('2026-10-08T15:12:00Z').getTime();
    expect(isSignalLost('2026-10-08T15:05:00Z', now)).toBe(false);
    expect(isSignalLost('2026-10-08T15:01:00Z', now)).toBe(true);
    expect(isSignalLost(null, now)).toBe(true);
  });
});
