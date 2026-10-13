import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { contractBadgeStatus, contractStatusLabel } from '../../../core/models/contract.models';
import { ContractService } from '../../../core/services/contract.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** Inicio del cliente (Fig. 9, PRD-06 HU-06-10): vehículos activos, próximo pago y contratos vigentes. */
@Component({
  selector: 'fs-portal-home',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, PageHeader, StatusBadge, LimaDatePipe, PenCurrencyPipe],
  template: `
    <fs-page-header [title]="'Bienvenido, ' + firstName()" subtitle="Tu portal de alquiler de vehículos">
      <a mat-flat-button routerLink="/portal/catalogo"><mat-icon>car_rental</mat-icon>Alquilar vehículo</a>
    </fs-page-header>

    @if (profileIncomplete()) {
      <div class="notice" role="status">
        <mat-icon aria-hidden="true">badge</mat-icon>
        <div>
          <strong>Completa tu perfil</strong>
          <p>Registra tu licencia de conducir vigente en "Mi perfil" para poder solicitar un alquiler.</p>
        </div>
        <a mat-stroked-button routerLink="/portal/perfil">Ir a mi perfil</a>
      </div>
    }

    @if (dashboard.isLoading() && !dashboard.hasValue()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando resumen" />
    }

    @if (dashboard.hasValue()) {
      @let d = dashboard.value();
      <section class="cards" aria-label="Resumen">
        <a class="card fs-card" routerLink="/portal/mis-autos">
          <span class="card-label">Vehículos activos</span>
          <span class="card-value fs-numeric">{{ d.activeVehicles }}</span>
          <span class="card-note">{{ d.pendingRequests ? d.pendingRequests + (d.pendingRequests === 1 ? ' solicitud' : ' solicitudes') + ' en curso' : 'En alquiler ahora' }}</span>
        </a>
        <a class="card fs-card" [class.alert]="d.nextPayment?.overdue" [routerLink]="d.nextPayment ? ['/portal/facturas', d.nextPayment.invoiceId] : ['/portal/facturas']">
          <span class="card-label">Próximo pago</span>
          @if (d.nextPayment; as p) {
            <span class="card-value fs-numeric">{{ p.balanceDue | penCurrency }}</span>
            <span class="card-note fs-numeric">{{ p.overdue ? 'Vencido el ' : 'Vence el ' }}{{ p.dueDate | limaDate }} · {{ p.invoiceNumber }}</span>
          } @else {
            <span class="card-value">Al día</span>
            <span class="card-note">No tienes saldos pendientes</span>
          }
        </a>
        <a class="card fs-card" routerLink="/portal/mis-autos">
          <span class="card-label">Contratos vigentes</span>
          <span class="card-value fs-numeric">{{ d.openContracts }}</span>
          <span class="card-note">Activos, por recoger o en revisión</span>
        </a>
      </section>

      <section class="fs-card list" aria-label="Mis vehículos">
        <div class="list-head">
          <h2>Mis vehículos</h2>
          <a mat-button routerLink="/portal/mis-autos">Ver todos</a>
        </div>
        @for (c of d.currentContracts; track c.id) {
          <a class="row" routerLink="/portal/mis-autos">
            <span class="row-main">
              <strong>{{ c.vehicleName }}</strong>
              <span class="muted">{{ c.plate }} · {{ c.contractNumber }}</span>
            </span>
            <span class="row-dates fs-numeric">Hasta el {{ c.endDate | limaDate }}</span>
            <fs-status-badge [status]="badge(c)" [label]="label(c)" />
          </a>
        } @empty {
          <div class="empty">
            <mat-icon aria-hidden="true">directions_car</mat-icon>
            <p>Aún no tienes alquileres vigentes.</p>
            <a mat-flat-button routerLink="/portal/catalogo">Ver vehículos disponibles</a>
          </div>
        }
      </section>
    }
  `,
  styles: `
    .notice {
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--fs-space-3);
      margin-bottom: var(--fs-space-5); padding: var(--fs-space-4);
      border-radius: var(--fs-radius-md); background: var(--fs-warning-soft);
    }
    .notice > mat-icon { color: var(--fs-warning); }
    .notice div { flex: 1 1 260px; }
    .notice p { margin: 2px 0 0; color: var(--fs-text); font-size: var(--fs-text-sm); }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--fs-space-3); margin-bottom: var(--fs-space-4); }
    .card { display: flex; flex-direction: column; gap: var(--fs-space-1); padding: var(--fs-space-4) var(--fs-space-5);
      color: var(--fs-text); text-decoration: none; transition: border-color var(--fs-duration-fast) var(--fs-ease); }
    .card:hover { border-color: var(--fs-primary); }
    .card.alert { border-color: var(--fs-danger); background: var(--fs-danger-soft); }
    .card-label { color: var(--fs-text-muted); font-size: var(--fs-text-xs); text-transform: uppercase; letter-spacing: 0.06em; }
    .card-value { font-family: var(--fs-font-heading); font-size: var(--fs-text-2xl); font-weight: 600; }
    .card-note { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .list { padding: var(--fs-space-2) 0; }
    .list-head { display: flex; align-items: center; justify-content: space-between; padding: var(--fs-space-2) var(--fs-space-5); }
    .list-head h2 { margin: 0; font-size: var(--fs-text-lg); }
    .row { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: var(--fs-space-4);
      padding: var(--fs-space-3) var(--fs-space-5); border-top: 1px solid var(--fs-border); color: inherit; text-decoration: none; }
    .row:hover { background: var(--fs-surface-muted); }
    .row-main { display: flex; flex-direction: column; }
    .row-dates, .muted { color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .empty { display: flex; flex-direction: column; align-items: center; gap: var(--fs-space-2); padding: var(--fs-space-6);
      border-top: 1px solid var(--fs-border); color: var(--fs-text-muted); text-align: center; }
    .empty mat-icon { font-size: 36px; width: 36px; height: 36px; color: var(--fs-text-subtle); }
    @media (max-width: 599.98px) {
      .row { grid-template-columns: 1fr auto; padding: var(--fs-space-3) var(--fs-space-4); }
      .row-dates { grid-column: 1; }
      .list-head { padding: var(--fs-space-2) var(--fs-space-4); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalHome {
  private readonly auth = inject(AuthService);
  private readonly contracts = inject(ContractService);

  protected readonly firstName = computed(() => this.auth.user()?.fullName.split(' ')[0] ?? '');
  protected readonly profileIncomplete = computed(() => this.auth.user()?.profileComplete === false);
  protected readonly badge = contractBadgeStatus;
  protected readonly label = contractStatusLabel;
  protected readonly dashboard = rxResource({ stream: () => this.contracts.myDashboard() });
}
