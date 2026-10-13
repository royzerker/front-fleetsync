import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { NavItem, STAFF_NAVIGATION } from '../../../core/navigation/navigation';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/**
 * Inicio del personal. Muestra accesos a los módulos permitidos; el dashboard
 * de KPIs (PRD-10) reemplaza esta vista en la etapa 11.
 */
@Component({
  selector: 'fs-staff-home',
  imports: [RouterLink, MatIconModule, PageHeader],
  template: `
    <fs-page-header [title]="'Hola, ' + firstName()" subtitle="Accesos rápidos a tus módulos" />
    <section class="grid" aria-label="Módulos disponibles">
      @for (item of shortcuts(); track item.route) {
        <a class="tile fs-card" [routerLink]="item.route">
          <span class="icon" aria-hidden="true"><mat-icon>{{ item.icon }}</mat-icon></span>
          <span class="label">{{ item.label }}</span>
          <mat-icon class="arrow" aria-hidden="true">chevron_right</mat-icon>
        </a>
      }
    </section>
    <p class="note fs-muted">El panel de indicadores (ocupación, ingresos, morosidad) estará disponible en la etapa 11.</p>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--fs-space-3); }
    .tile {
      display: flex; align-items: center; gap: var(--fs-space-3); min-height: 64px;
      padding: var(--fs-space-3) var(--fs-space-4); color: var(--fs-text); text-decoration: none;
      transition: border-color var(--fs-duration-fast) var(--fs-ease), box-shadow var(--fs-duration-fast) var(--fs-ease);
    }
    .tile:hover { border-color: var(--fs-primary); box-shadow: var(--fs-shadow-md); }
    .icon {
      display: grid; place-items: center; width: 36px; height: 36px; flex: none;
      border-radius: var(--fs-radius-sm); background: var(--fs-primary-soft); color: var(--fs-primary-hover);
    }
    .label { flex: 1; font-weight: 600; }
    .arrow { color: var(--fs-text-subtle); }
    .note { margin-top: var(--fs-space-5); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffHome {
  private readonly auth = inject(AuthService);

  protected readonly firstName = computed(() => this.auth.user()?.fullName.split(' ')[0] ?? '');

  protected readonly shortcuts = computed<NavItem[]>(() => {
    this.auth.user();
    return STAFF_NAVIGATION.flatMap((section) => section.items).filter(
      (item) => item.route !== '/dashboard' && this.auth.hasAnyPermission(item.permissions),
    );
  });
}
