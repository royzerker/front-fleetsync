import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Observable } from 'rxjs';

import { MAINTENANCE_STATUS_LABELS, MAINTENANCE_TYPE_LABELS } from '../../../core/models/maintenance.models';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { MaintenanceActions } from './maintenance-actions';

/** Historial de mantenimientos del vehículo con costo acumulado (PRD-05 HU-05-05). */
@Component({
  selector: 'fs-vehicle-maintenance',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, StatusBadge, HasPermissionDirective, LimaDatePipe, PenCurrencyPipe],
  template: `
    <div class="head">
      <h2>Mantenimientos</h2>
      <button mat-stroked-button type="button" *fsHasPermission="'maintenance.create'" (click)="run(actions.schedule({ vehicleId: vehicleId() }))">
        <mat-icon>add</mat-icon>Programar
      </button>
    </div>
    @if (history.isLoading() && !history.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando mantenimientos" />
    }
    @if (history.hasValue()) {
      @let h = history.value();
      <p class="total fs-numeric">
        Costo acumulado <strong>{{ h.totalCost | penCurrency }}</strong> en {{ h.completedCount }}
        {{ h.completedCount === 1 ? 'servicio completado' : 'servicios completados' }}
      </p>
      <ul class="list">
        @for (m of h.records; track m.id) {
          <li>
            <span class="main">
              <strong>{{ typeLabels[m.maintenanceType] }}</strong>
              <span class="muted fs-numeric">{{ m.scheduledDate | limaDate }}{{ m.workshopName ? ' · ' + m.workshopName : '' }}</span>
              @if (m.description) {
                <span class="muted desc">{{ m.description }}</span>
              }
            </span>
            <span class="side">
              <fs-status-badge [status]="m.status" [label]="statusLabels[m.status]" />
              @if (m.cost !== null) {
                <span class="fs-numeric">{{ m.cost | penCurrency }}</span>
              }
              <span class="actions" *fsHasPermission="'maintenance.update'">
                @if (m.status === 'PROGRAMADO') {
                  <button mat-button type="button" (click)="run(actions.start(m))">Iniciar</button>
                }
                @if (m.status === 'EN_PROCESO') {
                  <button mat-button type="button" (click)="run(actions.complete(m))">Completar</button>
                }
              </span>
            </span>
          </li>
        } @empty {
          <li class="empty">Sin mantenimientos registrados.</li>
        }
      </ul>
    }
  `,
  styles: `
    .head { display: flex; align-items: center; justify-content: space-between; gap: var(--fs-space-2); margin-bottom: var(--fs-space-2); }
    h2 { margin: 0; font-size: var(--fs-text-lg); }
    .total { margin: 0 0 var(--fs-space-3); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .total strong { color: var(--fs-text); }
    .list { margin: 0; padding: 0; list-style: none; }
    li { display: flex; justify-content: space-between; gap: var(--fs-space-3); padding: var(--fs-space-3) 0; border-top: 1px solid var(--fs-border); }
    .main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .side { display: flex; flex-direction: column; align-items: flex-end; gap: var(--fs-space-1); font-size: var(--fs-text-sm); }
    .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .desc { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .empty { justify-content: center; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleMaintenance {
  private readonly api = inject(MaintenanceService);
  protected readonly actions = inject(MaintenanceActions);

  readonly vehicleId = input.required<string>();
  /** Avisa al detalle para recargar el estado del vehículo. */
  readonly changed = output<void>();

  protected readonly typeLabels: Record<string, string> = MAINTENANCE_TYPE_LABELS;
  protected readonly statusLabels: Record<string, string> = MAINTENANCE_STATUS_LABELS;
  private readonly tick = signal(0);

  protected readonly history = rxResource({
    params: () => ({ id: this.vehicleId(), tick: this.tick() }),
    stream: ({ params }) => this.api.vehicleHistory(params.id),
  });

  protected run(action: Observable<unknown>): void {
    action.subscribe(() => {
      this.tick.update((t) => t + 1);
      this.changed.emit();
    });
  }
}
