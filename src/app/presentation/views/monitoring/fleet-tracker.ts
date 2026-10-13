import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiError } from '../../../core/models/api-error';
import {
  VehiclePosition,
  VehiclePositionMessage,
  VehicleStatusMessage,
  applyPosition,
} from '../../../core/models/tracking.models';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { TrackingService } from '../../../core/services/tracking.service';

/**
 * Estado del mapa de flota (PRD-04 §10 "TrackingService"): snapshot REST al
 * abrir y en cada (re)conexión, más las posiciones y estados que llegan por
 * WebSocket. Se provee en la vista: vive mientras el mapa está abierto.
 */
@Injectable()
export class FleetTracker {
  private readonly api = inject(TrackingService);
  private readonly realtime = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly byId = signal<ReadonlyMap<string, VehiclePosition>>(new Map());
  readonly positions = this.byId.asReadonly();
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    if (this.realtime.state() !== 'connected') {
      this.loadSnapshot();
    }
    // Al (re)conectar se pide el snapshot: el WebSocket no reenvía lo perdido.
    this.realtime.connected$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadSnapshot());
    this.realtime
      .watch<VehiclePositionMessage>('/topic/fleet.positions')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.update(message.vehicleId, (current) => applyPosition(current, message)));
    this.realtime
      .watch<VehicleStatusMessage>('/topic/fleet.status')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.update(message.vehicleId, (current) => ({ ...current, status: message.newStatus })));
  }

  loadSnapshot(): void {
    this.api.positions().subscribe({
      next: (positions) => {
        this.byId.set(new Map(positions.map((position) => [position.vehicleId, position])));
        this.loading.set(false);
        this.error.set('');
      },
      error: (error: ApiError) => {
        this.loading.set(false);
        this.error.set(error.detail);
      },
    });
  }

  private update(vehicleId: string, change: (current: VehiclePosition) => VehiclePosition): void {
    const current = this.byId().get(vehicleId);
    if (!current) {
      return; // vehículo fuera del snapshot (ej. dado de alta después): llegará en la próxima reconexión
    }
    const next = change(current);
    if (next !== current) {
      this.byId.update((map) => new Map(map).set(vehicleId, next));
    }
  }
}
