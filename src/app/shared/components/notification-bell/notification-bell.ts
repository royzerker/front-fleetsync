import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { AlertSeverity, AppNotification, alertLinkRoute } from '../../../core/models/alert.models';
import { NotificationCenter } from '../../../core/realtime/notification-center';
import { LimaDatePipe } from '../../pipes/lima-date.pipe';

const SEVERITY_ICONS: Record<AlertSeverity, string> = {
  BAJA: 'info',
  MEDIA: 'notifications',
  ALTA: 'warning',
  CRITICA: 'error',
};

/** Campana con contador de no leídas y panel de las últimas 20 (PRD-09 HU-09-02). */
@Component({
  selector: 'fs-notification-bell',
  imports: [RouterLink, MatBadgeModule, MatButtonModule, MatIconModule, MatMenuModule, MatProgressBarModule, LimaDatePipe],
  template: `
    <button
      mat-icon-button
      type="button"
      class="bell"
      [matMenuTriggerFor]="panel"
      (menuOpened)="center.loadLatest()"
      [attr.aria-label]="ariaLabel()"
    >
      <mat-icon
        [matBadge]="badge()"
        [matBadgeHidden]="center.unreadCount() === 0"
        matBadgeColor="warn"
        matBadgeOverlap
        aria-hidden="false"
      >
        notifications
      </mat-icon>
    </button>

    <mat-menu #panel="matMenu" xPosition="before" class="fs-notification-panel">
      <div class="panel" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
        <div class="panel-head">
          <h2>Notificaciones</h2>
          @if (center.unreadCount() > 0) {
            <button mat-button type="button" (click)="center.markAllRead()">Marcar todas como leídas</button>
          }
        </div>
        @if (center.loading() && center.items().length === 0) {
          <mat-progress-bar mode="indeterminate" aria-label="Cargando notificaciones" />
        }
        @if (center.items().length === 0 && !center.loading()) {
          <p class="empty">
            <mat-icon aria-hidden="true">notifications_off</mat-icon>
            No tienes notificaciones.
          </p>
        } @else {
          <ul class="list">
            @for (item of center.items(); track item.id) {
              <li>
                <button type="button" class="item" [class.unread]="!item.readAt" (click)="open(item)">
                  <mat-icon class="severity" [class]="'severity sev-' + item.severity" aria-hidden="true">
                    {{ icons[item.severity] }}
                  </mat-icon>
                  <span class="text">
                    <span class="title">{{ item.title }}</span>
                    <span class="message">{{ item.message }}</span>
                    <span class="time fs-numeric">{{ item.createdAt | limaDate: 'datetime' }}</span>
                  </span>
                  @if (!item.readAt) {
                    <span class="dot" aria-label="Sin leer"></span>
                  }
                </button>
              </li>
            }
          </ul>
        }
        @if (showInbox()) {
          <a mat-button class="inbox-link" routerLink="/alertas">Ver bandeja de alertas</a>
        }
      </div>
    </mat-menu>
  `,
  styles: `
    .bell mat-icon { overflow: visible; }
    .panel { width: min(380px, 92vw); }
    .panel-head {
      display: flex; align-items: center; justify-content: space-between; gap: var(--fs-space-2);
      padding: var(--fs-space-2) var(--fs-space-3) var(--fs-space-2) var(--fs-space-4);
      border-bottom: 1px solid var(--fs-border);
    }
    h2 { margin: 0; font-size: var(--fs-text-md); }
    .list { margin: 0; padding: 0; list-style: none; max-height: 420px; overflow-y: auto; }
    .item {
      display: flex; gap: var(--fs-space-3); align-items: flex-start; width: 100%;
      padding: var(--fs-space-3) var(--fs-space-4); border: 0; border-bottom: 1px solid var(--fs-border);
      background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
    }
    .item:hover, .item:focus-visible { background: var(--fs-surface-muted); }
    .item.unread { background: var(--fs-info-soft); }
    .item.unread:hover { background: color-mix(in srgb, var(--fs-info-soft) 70%, var(--fs-surface-muted)); }
    .severity { flex: none; font-size: 20px; width: 20px; height: 20px; }
    .sev-BAJA { color: var(--fs-info); }
    .sev-MEDIA { color: var(--fs-warning); }
    .sev-ALTA, .sev-CRITICA { color: var(--fs-danger); }
    .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
    .title { font-weight: 600; font-size: var(--fs-text-sm); }
    .message {
      color: var(--fs-text-muted); font-size: var(--fs-text-sm);
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .time { color: var(--fs-text-subtle); font-size: var(--fs-text-xs); }
    .dot { flex: none; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--fs-primary); }
    .empty {
      display: flex; flex-direction: column; align-items: center; gap: var(--fs-space-2);
      margin: 0; padding: var(--fs-space-6) var(--fs-space-4); color: var(--fs-text-muted); font-size: var(--fs-text-sm);
    }
    .inbox-link { display: flex; width: 100%; border-radius: 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationBell {
  protected readonly center = inject(NotificationCenter);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Área del layout: define a qué vista lleva cada enlace. */
  readonly area = input<'staff' | 'portal'>('staff');

  protected readonly icons = SEVERITY_ICONS;
  protected readonly badge = computed(() => (this.center.unreadCount() > 99 ? '99+' : String(this.center.unreadCount())));
  protected readonly ariaLabel = computed(() => {
    const count = this.center.unreadCount();
    return count === 0 ? 'Notificaciones' : `Notificaciones, ${count} sin leer`;
  });
  protected readonly showInbox = computed(() => this.area() === 'staff' && this.auth.hasPermission('alert.read'));

  protected open(notification: AppNotification): void {
    this.center.markRead(notification);
    const route = alertLinkRoute(notification.link, this.area());
    if (route) {
      void this.router.navigate(route);
    }
  }
}
