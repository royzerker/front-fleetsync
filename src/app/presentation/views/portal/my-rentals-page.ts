import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { ContractSummary, contractBadgeStatus, contractStatusLabel } from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';
import { ContractModal } from './contract-modal';

type Tab = 'current' | 'history';

/** "Mis autos" del cliente (Fig. 11, PRD-06 HU-06-09): vigentes e historial, con modal de contrato. */
@Component({
  selector: 'fs-my-rentals-page',
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, MatIconModule, MatProgressBarModule, PageHeader, StatusBadge,
    LimaDatePipe, PenCurrencyPipe],
  template: `
    <fs-page-header title="Mis autos" subtitle="Tus solicitudes, alquileres vigentes e historial">
      <a mat-flat-button routerLink="/portal/catalogo"><mat-icon>car_rental</mat-icon>Alquilar otro vehículo</a>
    </fs-page-header>

    <mat-button-toggle-group class="tabs" [value]="tab()" (change)="tab.set($event.value)" aria-label="Vista" hideSingleSelectionIndicator>
      <mat-button-toggle value="current">Vigentes ({{ current().length }})</mat-button-toggle>
      <mat-button-toggle value="history">Historial ({{ history().length }})</mat-button-toggle>
    </mat-button-toggle-group>

    @if (result.isLoading() && !result.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando contratos" />
    }
    @if (loadError()) {
      <p class="error" role="alert">{{ loadError() }}</p>
    }

    <ul class="grid">
      @for (c of (tab() === 'current' ? current() : history()); track c.id) {
        <li>
          <button type="button" class="card fs-card" (click)="open(c)" [attr.aria-label]="'Ver contrato ' + c.contractNumber">
            <span class="head">
              <span>
                <strong class="name">{{ c.vehicleName }}</strong>
                <span class="muted plate">{{ c.plate }}</span>
              </span>
              <fs-status-badge [status]="badge(c)" [label]="label(c)" />
            </span>
            <span class="dates fs-numeric">
              <mat-icon aria-hidden="true">event</mat-icon>{{ c.startDate | limaDate }} – {{ c.endDate | limaDate }}
            </span>
            <span class="foot">
              <span class="muted fs-numeric">{{ c.contractNumber }}</span>
              <span class="fs-numeric strong">{{ c.totalAmount | penCurrency }}</span>
            </span>
            @if (c.balanceDue > 0) {
              <span class="due fs-numeric">Saldo pendiente {{ c.balanceDue | penCurrency }}</span>
            }
          </button>
        </li>
      } @empty {
        @if (result.hasValue()) {
          <li class="empty">
            <mat-icon aria-hidden="true">directions_car</mat-icon>
            <p>{{ tab() === 'current' ? 'No tienes alquileres vigentes.' : 'Aún no tienes alquileres finalizados.' }}</p>
            @if (tab() === 'current') {
              <a mat-flat-button routerLink="/portal/catalogo">Ver vehículos disponibles</a>
            }
          </li>
        }
      }
    </ul>
  `,
  styles: `
    .tabs { margin-bottom: var(--fs-space-4); }
    .error { color: var(--fs-danger); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: var(--fs-space-3); margin: 0; padding: 0; list-style: none; }
    .card { display: flex; flex-direction: column; gap: var(--fs-space-3); width: 100%; padding: var(--fs-space-4) var(--fs-space-5);
      color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--fs-duration-fast) var(--fs-ease); }
    .card:hover, .card:focus-visible { border-color: var(--fs-primary); }
    .head, .foot { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--fs-space-2); }
    .head > span:first-child { display: flex; flex-direction: column; }
    .name { font-family: var(--fs-font-heading); font-size: var(--fs-text-md); }
    .plate { letter-spacing: 0.04em; }
    .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .dates { display: inline-flex; align-items: center; gap: var(--fs-space-2); font-size: var(--fs-text-sm); }
    .dates mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--fs-text-subtle); }
    .strong { font-weight: 600; }
    .due { color: var(--fs-danger); font-size: var(--fs-text-sm); font-weight: 600; }
    .empty { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; gap: var(--fs-space-2);
      padding: var(--fs-space-6); color: var(--fs-text-muted); text-align: center; }
    .empty mat-icon { font-size: 36px; width: 36px; height: 36px; color: var(--fs-text-subtle); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyRentalsPage {
  private readonly contracts = inject(ContractService);
  private readonly dialog = inject(MatDialog);

  protected readonly badge = contractBadgeStatus;
  protected readonly label = contractStatusLabel;
  protected readonly tab = signal<Tab>('current');
  private readonly tick = signal(0);

  /** El backend limita la consulta a los contratos del cliente autenticado. */
  protected readonly result = rxResource({
    params: () => this.tick(),
    stream: () => this.contracts.list({ page: 0, size: 100, sort: 'startDate,desc' }),
  });
  private readonly all = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly current = computed(() => this.all().filter((c) => ['PENDIENTE', 'ACTIVO', 'VENCIDO'].includes(c.status)));
  protected readonly history = computed(() => this.all().filter((c) => ['COMPLETADO', 'CANCELADO'].includes(c.status)));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected open(contract: ContractSummary): void {
    this.dialog
      .open(ContractModal, { data: { id: contract.id }, width: '520px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.tick.update((t) => t + 1));
  }
}
