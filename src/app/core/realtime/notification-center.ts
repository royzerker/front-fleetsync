import { Injectable, effect, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuthService } from '../auth/auth.service';
import { AppNotification, NotificationMessage } from '../models/alert.models';
import { AlertService } from '../services/alert.service';
import { RealtimeService } from './realtime.service';

const DESTINATION = '/user/queue/notifications';
const MAX_ITEMS = 20;

/**
 * Estado de la campana (PRD-09 HU-09-02): contador de no leídas y últimas 20
 * notificaciones. El contador se pide por REST al conectar (el WebSocket no
 * reenvía lo perdido) y luego se actualiza con cada mensaje en tiempo real.
 */
@Injectable({ providedIn: 'root' })
export class NotificationCenter {
  private readonly api = inject(AlertService);
  private readonly auth = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly realtime = inject(RealtimeService);

  private readonly unread = signal(0);
  private readonly list = signal<AppNotification[]>([]);
  private readonly loadingSignal = signal(false);

  readonly unreadCount = this.unread.asReadonly();
  readonly items = this.list.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();

  constructor() {
    this.realtime.connected$.subscribe(() => this.refreshCount());
    this.realtime.watch<NotificationMessage>(DESTINATION).subscribe((message) => this.receive(message));
    effect(() => {
      if (!this.auth.isAuthenticated()) {
        this.unread.set(0);
        this.list.set([]);
      }
    });
  }

  refreshCount(): void {
    this.api.unreadCount().subscribe({ next: (count) => this.unread.set(count), error: () => undefined });
  }

  /** Carga las últimas 20 (al abrir el panel). */
  loadLatest(): void {
    this.loadingSignal.set(true);
    this.api.myNotifications(MAX_ITEMS).subscribe({
      next: (page) => {
        this.list.set(page.content);
        this.loadingSignal.set(false);
      },
      error: () => this.loadingSignal.set(false),
    });
    this.refreshCount();
  }

  markRead(notification: AppNotification): void {
    if (notification.readAt) {
      return;
    }
    this.api.markNotificationRead(notification.id).subscribe({
      next: (updated) => {
        this.list.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.unread.update((count) => Math.max(0, count - 1));
      },
      error: () => undefined,
    });
  }

  markAllRead(): void {
    this.api.markAllNotificationsRead().subscribe({
      next: () => {
        const now = new Date().toISOString();
        this.list.update((items) => items.map((item) => (item.readAt ? item : { ...item, readAt: now })));
        this.unread.set(0);
      },
      error: () => undefined,
    });
  }

  private receive(message: NotificationMessage): void {
    this.unread.update((count) => count + 1);
    const notification: AppNotification = {
      id: message.notificationId,
      alertId: message.alertId,
      alertType: message.alertType,
      severity: message.severity,
      title: message.title,
      message: message.message,
      link: message.link,
      createdAt: message.occurredAt,
      readAt: null,
    };
    this.list.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)].slice(0, MAX_ITEMS));
    const urgent = message.severity === 'ALTA' || message.severity === 'CRITICA';
    this.snackBar.open(message.title, 'Cerrar', {
      duration: urgent ? 8000 : 5000,
      panelClass: urgent ? 'fs-snack-error' : undefined,
      politeness: urgent ? 'assertive' : 'polite',
    });
  }
}
