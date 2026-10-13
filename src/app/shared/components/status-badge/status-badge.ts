import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

const STATUS_MAP: Record<string, { tone: BadgeTone; label: string }> = {
  DISPONIBLE: { tone: 'success', label: 'Disponible' },
  ALQUILADO: { tone: 'warning', label: 'Alquilado' },
  MANTENIMIENTO: { tone: 'info', label: 'Mantenimiento' },
  FUERA_DE_SERVICIO: { tone: 'danger', label: 'Fuera de servicio' },

  AL_DIA: { tone: 'success', label: 'Al día' },
  MOROSO: { tone: 'danger', label: 'Moroso' },
  ACTIVO: { tone: 'success', label: 'Activo' },
  BLOQUEADO: { tone: 'danger', label: 'Bloqueado' },
  INACTIVO: { tone: 'neutral', label: 'Inactivo' },

  PENDIENTE: { tone: 'warning', label: 'Pendiente' },
  VENCIDO: { tone: 'danger', label: 'Vencido' },
  COMPLETADO: { tone: 'neutral', label: 'Completado' },
  CANCELADO: { tone: 'neutral', label: 'Cancelado' },

  EN_REVISION: { tone: 'warning', label: 'En revisión' },
  POR_RECOGER: { tone: 'info', label: 'Por recoger' },

  PARCIAL: { tone: 'warning', label: 'Parcial' },
  PAGADA: { tone: 'success', label: 'Pagada' },
  VENCIDA: { tone: 'danger', label: 'Vencida' },
  ANULADA: { tone: 'neutral', label: 'Anulada' },

  PROGRAMADO: { tone: 'info', label: 'Programado' },
  EN_PROCESO: { tone: 'warning', label: 'En proceso' },

  REGISTRADO: { tone: 'success', label: 'Registrado' },
  ANULADO: { tone: 'neutral', label: 'Anulado' },

  ABIERTA: { tone: 'warning', label: 'Abierta' },
  LEIDA: { tone: 'info', label: 'Leída' },
  RESUELTA: { tone: 'success', label: 'Resuelta' },
  DESCARTADA: { tone: 'neutral', label: 'Descartada' },
  BAJA: { tone: 'info', label: 'Baja' },
  MEDIA: { tone: 'warning', label: 'Media' },
  ALTA: { tone: 'danger', label: 'Alta' },
  CRITICA: { tone: 'danger', label: 'Crítica' },

  CUMPLE: { tone: 'success', label: 'Cumple' },
  INCUMPLE: { tone: 'danger', label: 'Incumple' },
  SIN_MEDICION: { tone: 'neutral', label: 'Sin mediciones' },

  ENABLED: { tone: 'success', label: 'Activo' },
  DISABLED: { tone: 'neutral', label: 'Inactivo' },
};

@Component({
  selector: 'fs-status-badge',
  template: `<span class="badge" [class]="'badge badge--' + tone()">{{ text() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 10px;
      border-radius: 999px;
      font-size: var(--fs-text-xs);
      font-weight: 600;
      line-height: 1.6;
      white-space: nowrap;
    }
    .badge--success { color: var(--fs-success); background: var(--fs-success-soft); }
    .badge--warning { color: var(--fs-warning); background: var(--fs-warning-soft); }
    .badge--info { color: var(--fs-info); background: var(--fs-info-soft); }
    .badge--danger { color: var(--fs-danger); background: var(--fs-danger-soft); }
    .badge--neutral { color: var(--fs-neutral); background: var(--fs-neutral-soft); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadge {
  readonly status = input.required<string>();

  readonly label = input<string>();

  readonly toneOverride = input<BadgeTone | undefined>(undefined, { alias: 'tone' });

  protected readonly tone = computed(() => this.toneOverride() ?? STATUS_MAP[this.status()]?.tone ?? 'neutral');
  protected readonly text = computed(() => this.label() ?? STATUS_MAP[this.status()]?.label ?? this.status());
}
