import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { RealtimeService } from '../../../core/realtime/realtime.service';

/** Estado del canal en tiempo real: "En vivo" o "Reconectando…" (PRD-04 HU-04-03). */
@Component({
  selector: 'fs-live-indicator',
  template: `
    <span class="live" [class.on]="connected()" role="status">
      <span class="dot" aria-hidden="true"></span>
      {{ connected() ? 'En vivo' : 'Reconectando…' }}
    </span>
  `,
  styles: `
    .live {
      display: inline-flex; align-items: center; gap: var(--fs-space-2);
      color: var(--fs-text-muted); font-size: var(--fs-text-sm); white-space: nowrap;
    }
    .live.on { color: var(--fs-success); }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
    .live.on .dot { box-shadow: 0 0 0 3px var(--fs-success-soft); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveIndicator {
  private readonly realtime = inject(RealtimeService);
  protected readonly connected = computed(() => this.realtime.state() === 'connected');
}
