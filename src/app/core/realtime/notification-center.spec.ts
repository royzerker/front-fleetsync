import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { NotificationMessage, alertLinkRoute } from '../models/alert.models';
import { NotificationCenter } from './notification-center';
import { RealtimeService, expiresSoon } from './realtime.service';

class FakeRealtime {
  readonly connected$ = new Subject<void>();
  readonly messages = new Subject<NotificationMessage>();
  watch() {
    return this.messages.asObservable();
  }
}

function message(overrides: Partial<NotificationMessage> = {}): NotificationMessage {
  return {
    type: 'NOTIFICATION',
    notificationId: 'n-1',
    alertId: 'a-1',
    alertType: 'FACTURA_VENCIDA',
    severity: 'ALTA',
    title: 'Factura B001-00000870 vencida',
    message: 'Saldo vencido',
    link: { entity: 'invoice', id: 'i-1' },
    occurredAt: '2026-10-08T05:30:00Z',
    ...overrides,
  };
}

describe('NotificationCenter', () => {
  let center: NotificationCenter;
  let realtime: FakeRealtime;
  let http: HttpTestingController;

  beforeEach(() => {
    realtime = new FakeRealtime();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: RealtimeService, useValue: realtime },
      ],
    });
    center = TestBed.inject(NotificationCenter);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('al conectar pide el contador por REST', () => {
    realtime.connected$.next();
    http.expectOne('/api/v1/me/notifications/unread-count').flush({ count: 4 });
    expect(center.unreadCount()).toBe(4);
  });

  it('un mensaje en tiempo real incrementa el contador y aparece primero en la lista', () => {
    realtime.messages.next(message());
    realtime.messages.next(message({ notificationId: 'n-2', title: 'Segunda' }));

    expect(center.unreadCount()).toBe(2);
    expect(center.items().map((item) => item.id)).toEqual(['n-2', 'n-1']);
  });

  it('marcar como leída descuenta una sola vez', () => {
    realtime.messages.next(message());
    const item = center.items()[0];

    center.markRead(item);
    http.expectOne('/api/v1/me/notifications/n-1/read').flush({ ...item, readAt: '2026-10-08T06:00:00Z' });
    center.markRead(center.items()[0]);

    expect(center.unreadCount()).toBe(0);
    expect(center.items()[0].readAt).not.toBeNull();
  });
});

describe('utilidades de tiempo real', () => {
  const token = (exp: number) => `x.${btoa(JSON.stringify({ exp }))}.y`;

  it('expiresSoon detecta tokens vencidos o por vencer', () => {
    const now = 1_000_000;
    expect(expiresSoon(token(now + 600), now)).toBe(false);
    expect(expiresSoon(token(now + 10), now)).toBe(true);
    expect(expiresSoon('no-es-jwt', now)).toBe(true);
  });

  it('alertLinkRoute lleva a la vista según el área', () => {
    expect(alertLinkRoute({ entity: 'vehicle', id: 'v-1' }, 'staff')).toEqual(['/flota/vehiculos', 'v-1']);
    expect(alertLinkRoute({ entity: 'invoice', id: 'i-1' }, 'portal')).toEqual(['/portal/facturas']);
    expect(alertLinkRoute({ entity: 'vehicle', id: 'v-1' }, 'portal')).toBeNull();
    expect(alertLinkRoute(null, 'staff')).toBeNull();
  });
});
