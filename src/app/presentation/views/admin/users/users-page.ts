import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { INTERNAL_ROLES, UserQuery, UserSummary } from '../../../../core/models/admin.models';
import { ApiError } from '../../../../core/models/api-error';
import { RoleCode } from '../../../../core/models/api.models';
import { ROLE_LABELS } from '../../../../core/navigation/navigation';
import { NotificationService } from '../../../../core/services/notification.service';
import { UserAdminService } from '../../../../core/services/user-admin.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { HasPermissionDirective } from '../../../../shared/directives/has-permission.directive';
import { LimaDatePipe } from '../../../../shared/pipes/lima-date.pipe';
import { ResetLinkDialog } from './reset-link-dialog';
import { UserFormDialog, UserFormDialogData } from './user-form-dialog';

/** Gestión de usuarios internos (PRD-01 HU-01-07 y HU-01-08). */
@Component({
  selector: 'fs-users-page',
  imports: [
    FormsModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
    HasPermissionDirective,
    LimaDatePipe,
  ],
  templateUrl: './users-page.html',
  styleUrl: './users-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPage {
  private readonly users = inject(UserAdminService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  protected readonly roles = INTERNAL_ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly columns = ['fullName', 'role', 'phone', 'active', 'lastLoginAt', 'actions'];

  protected readonly search = signal('');
  protected readonly role = signal<RoleCode | ''>('');
  protected readonly active = signal<'' | 'true' | 'false'>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(20);
  protected readonly sort = signal('fullName,asc');
  private readonly refreshTick = signal(0);

  private readonly debouncedSearch = toSignal(
    toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' },
  );

  private readonly query = computed<UserQuery>(() => ({
    q: this.debouncedSearch().trim() || null,
    role: this.role() || null,
    active: this.active() === '' ? null : this.active() === 'true',
    page: this.pageIndex(),
    size: this.pageSize(),
    sort: this.sort(),
  }));

  protected readonly result = rxResource({
    params: () => ({ ...this.query(), tick: this.refreshTick() }),
    stream: ({ params }) => this.users.list(params),
  });

  protected readonly rows = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });

  protected readonly currentUserId = computed(() => this.auth.user()?.id);

  protected onSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected onFilterChange(): void {
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected onSort(sort: Sort): void {
    this.sort.set(sort.direction ? `${sort.active},${sort.direction}` : 'fullName,asc');
  }

  protected openCreate(): void {
    this.openForm({ mode: 'create' });
  }

  protected openEdit(user: UserSummary): void {
    this.openForm({ mode: 'edit', user });
  }

  protected toggleActive(user: UserSummary): void {
    const activate = !user.active;
    const data: ConfirmDialogData = activate
      ? { title: 'Activar usuario', message: `${user.fullName} podrá volver a iniciar sesión.`, confirmLabel: 'Activar' }
      : {
          title: 'Desactivar usuario',
          message: `${user.fullName} no podrá iniciar sesión y se cerrarán sus sesiones abiertas.`,
          confirmLabel: 'Desactivar',
          danger: true,
        };
    this.dialog
      .open(ConfirmDialog, { data, width: '420px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() =>
        this.users.setActive(user.id, activate).subscribe({
          next: () => {
            this.notifications.success(activate ? 'Usuario activado' : 'Usuario desactivado');
            this.reload();
          },
          error: (error: ApiError) => this.notifications.error(error.detail),
        }),
      );
  }

  protected generateResetLink(user: UserSummary): void {
    this.users.createPasswordResetLink(user.id).subscribe({
      next: (link) => this.dialog.open(ResetLinkDialog, { data: { link, user }, width: '520px' }),
      error: (error: ApiError) => this.notifications.error(error.detail),
    });
  }

  private openForm(data: UserFormDialogData): void {
    this.dialog
      .open(UserFormDialog, { data, width: '560px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success(data.mode === 'create' ? 'Usuario creado' : 'Usuario actualizado');
        this.reload();
      });
  }

  private reload(): void {
    this.refreshTick.update((tick) => tick + 1);
  }
}
