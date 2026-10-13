import { Injectable, effect, inject, signal } from '@angular/core';
import { ReconnectionTimeMode, RxStomp, RxStompState } from '@stomp/rx-stomp';
import { Observable, catchError, firstValueFrom, map, of } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { TokenStorage } from '../auth/token-storage';

export type RealtimeState = 'disconnected' | 'connecting' | 'connected';

/** Margen para renovar el access token antes de conectar (segundos). */
const TOKEN_MARGIN_SECONDS = 30;

/**
 * Canal STOMP del backend (CLAUDE.md §8): conecta al iniciar sesión y se
 * desconecta al cerrarla. Reconecta con espera exponencial y envía en cada
 * CONNECT un access token vigente. Solo de salida servidor → cliente: las
 * mutaciones siempre van por REST.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStorage);
  private readonly stomp = new RxStomp();

  private readonly stateSignal = signal<RealtimeState>('disconnected');
  readonly state = this.stateSignal.asReadonly();

  /** Emite en cada conexión (también al reconectar): momento de pedir snapshots por REST. */
  readonly connected$: Observable<void> = this.stomp.connected$.pipe(map(() => undefined));

  constructor() {
    this.stomp.configure({
      brokerURL: brokerUrl(),
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      reconnectDelay: 2_000,
      maxReconnectDelay: 30_000,
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      beforeConnect: async (client: RxStomp) => {
        const token = await this.validToken();
        client.configure({ connectHeaders: token ? { Authorization: `Bearer ${token}` } : {} });
      },
    });

    this.stomp.connectionState$.subscribe((state) => this.stateSignal.set(toState(state)));
    // Un CONNECT rechazado por token vencido se corrige renovándolo antes del próximo intento.
    this.stomp.stompErrors$.subscribe((frame) => {
      if (/token/i.test(frame.headers['message'] ?? '')) {
        this.auth.refreshAccessToken().subscribe({ error: () => undefined });
      }
    });

    effect(() => {
      const loggedIn = this.auth.isAuthenticated();
      if (loggedIn && !this.stomp.active) {
        this.stomp.activate();
      } else if (!loggedIn && this.stomp.active) {
        void this.stomp.deactivate();
      }
    });
  }

  /** Suscripción a un destino; se mantiene a través de reconexiones. El cuerpo llega como JSON. */
  watch<T>(destination: string): Observable<T> {
    return this.stomp.watch({ destination }).pipe(map((message) => JSON.parse(message.body) as T));
  }

  private async validToken(): Promise<string | null> {
    const current = this.tokens.getAccessToken();
    if (current && !expiresSoon(current)) {
      return current;
    }
    return firstValueFrom(this.auth.refreshAccessToken().pipe(catchError(() => of(null))));
  }
}

function brokerUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${location.host}/ws`;
}

function toState(state: RxStompState): RealtimeState {
  if (state === RxStompState.OPEN) return 'connected';
  if (state === RxStompState.CONNECTING) return 'connecting';
  return 'disconnected';
}

/** Lee `exp` del JWT sin validarlo (la validación la hace el backend). */
export function expiresSoon(token: string, nowSeconds = Date.now() / 1000): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return !payload.exp || payload.exp - TOKEN_MARGIN_SECONDS <= nowSeconds;
  } catch {
    return true;
  }
}
