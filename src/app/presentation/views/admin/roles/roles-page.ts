import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { concatMap, forkJoin, from, toArray } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { MODULE_LABELS, PermissionGroup, Role } from '../../../../core/models/admin.models';
import { ApiError } from '../../../../core/models/api-error';
import { NotificationService } from '../../../../core/services/notification.service';
import { RoleAdminService } from '../../../../core/services/role-admin.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';

type Matrix = Record<string, Set<string>>;

/**
 * Matriz rol × permiso (PRD-01 HU-01-09). Los cambios se guardan juntos; el rol
 * ADMINISTRADOR siempre tiene todos los permisos y no se edita.
 */
@Component({
  selector: 'fs-roles-page',
  imports: [MatCheckboxModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, PageHeader],
  templateUrl: './roles-page.html',
  styleUrl: './roles-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesPage {
  private readonly roleService = inject(RoleAdminService);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  protected readonly moduleLabels = MODULE_LABELS;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal('');
  protected readonly roles = signal<Role[]>([]);
  protected readonly groups = signal<PermissionGroup[]>([]);
  private readonly saved = signal<Matrix>({});
  protected readonly draft = signal<Matrix>({});

  protected readonly canEdit = computed(() => {
    this.auth.user();
    return this.auth.hasPermission('role.update');
  });

  /** Roles con cambios pendientes respecto a lo guardado. */
  protected readonly changedRoles = computed(() =>
    this.roles().filter((role) => !sameSet(this.saved()[role.id], this.draft()[role.id])),
  );

  constructor() {
    this.load();
  }

  protected isChecked(role: Role, code: string): boolean {
    return this.draft()[role.id]?.has(code) ?? false;
  }

  protected toggle(role: Role, code: string, checked: boolean): void {
    this.draft.update((matrix) => {
      const next = new Set(matrix[role.id]);
      if (checked) {
        next.add(code);
      } else {
        next.delete(code);
      }
      return { ...matrix, [role.id]: next };
    });
  }

  protected countFor(role: Role): number {
    return this.draft()[role.id]?.size ?? 0;
  }

  protected discard(): void {
    this.draft.set(cloneMatrix(this.saved()));
  }

  protected save(): void {
    const changed = this.changedRoles();
    if (changed.length === 0) {
      return;
    }
    this.saving.set(true);
    from(changed)
      .pipe(
        concatMap((role) => this.roleService.updatePermissions(role.id, [...this.draft()[role.id]])),
        toArray(),
      )
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.applyRoles(this.roles().map((role) => updated.find((u) => u.id === role.id) ?? role));
          this.notifications.success('Permisos actualizados. Aplican desde la siguiente acción de cada usuario.');
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          this.notifications.error(error.detail);
          this.load();
        },
      });
  }

  private load(): void {
    this.loading.set(true);
    forkJoin({ roles: this.roleService.listRoles(), groups: this.roleService.listPermissions() }).subscribe({
      next: ({ roles, groups }) => {
        this.groups.set(groups);
        this.applyRoles(roles);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.loadError.set(error.detail);
        this.loading.set(false);
      },
    });
  }

  private applyRoles(roles: Role[]): void {
    const order = ['ADMINISTRADOR', 'OPERADOR', 'FINANZAS', 'CLIENTE'];
    const sorted = [...roles].sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
    const matrix: Matrix = Object.fromEntries(sorted.map((role) => [role.id, new Set(role.permissions)]));
    this.roles.set(sorted);
    this.saved.set(matrix);
    this.draft.set(cloneMatrix(matrix));
  }
}

function cloneMatrix(matrix: Matrix): Matrix {
  return Object.fromEntries(Object.entries(matrix).map(([id, codes]) => [id, new Set(codes)]));
}

function sameSet(a: Set<string> | undefined, b: Set<string> | undefined): boolean {
  if (!a || !b) {
    return a === b;
  }
  return a.size === b.size && [...a].every((code) => b.has(code));
}
