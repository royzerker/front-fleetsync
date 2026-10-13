import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, input, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import {
  NavSection,
  PORTAL_NAVIGATION,
  ROLE_LABELS,
  STAFF_NAVIGATION,
  ShellKind,
} from '../../../core/navigation/navigation';
import { NotificationBell } from '../../../shared/components/notification-bell/notification-bell';
import { ChangePasswordDialog } from './change-password-dialog';

/**
 * Layout autenticado: sidebar (fijo en escritorio, drawer en tablet/móvil),
 * barra superior con el menú del usuario y el contenido de la ruta.
 * `shell` llega desde `data` de la ruta: 'staff' o 'portal'.
 */
@Component({
  selector: 'fs-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    NotificationBell,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  readonly shell = input<ShellKind>('staff');

  private readonly sidenav = viewChild.required(MatSidenav);

  protected readonly user = this.auth.user;
  protected readonly roleLabel = computed(() => ROLE_LABELS[this.user()?.role ?? ''] ?? '');
  protected readonly initials = computed(() =>
    (this.user()?.fullName ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join(''),
  );

  /** Menú filtrado por permisos; las secciones vacías no se muestran. */
  protected readonly navigation = computed<NavSection[]>(() => {
    this.user(); // recalcula si cambian los permisos
    const sections = this.shell() === 'portal' ? PORTAL_NAVIGATION : STAFF_NAVIGATION;
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) => item.permissions.length === 0 || this.auth.hasAnyPermission(item.permissions),
        ),
      }))
      .filter((section) => section.items.length > 0);
  });

  protected readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 1023.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  constructor() {
    // En móvil el drawer se cierra al navegar.
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      if (this.isHandset()) {
        void this.sidenav().close();
      }
    });
  }

  protected toggleMenu(): void {
    void this.sidenav().toggle();
  }

  protected openChangePassword(): void {
    this.dialog.open(ChangePasswordDialog, { width: '440px', autoFocus: 'first-tabbable' });
  }

  protected logout(): void {
    this.auth.logout();
  }
}
