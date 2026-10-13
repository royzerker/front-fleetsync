import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { PageHeader } from '../../../shared/components/page-header/page-header';

/**
 * Marcador de un módulo planificado para una etapa posterior. Se reemplaza por
 * la vista real cuando se implementa su PRD (docs/PLAN-IMPLEMENTACION.md).
 */
@Component({
  selector: 'fs-coming-soon',
  imports: [MatIconModule, PageHeader],
  template: `
    <fs-page-header [title]="title()" />
    <section class="empty fs-card">
      <mat-icon aria-hidden="true">construction</mat-icon>
      <h2>Módulo en construcción</h2>
      <p>Esta sección se habilitará en la etapa {{ stage() }} del plan de implementación ({{ prd() }}).</p>
    </section>
  `,
  styles: `
    .empty {
      display: flex; flex-direction: column; align-items: center; text-align: center;
      gap: var(--fs-space-2); padding: var(--fs-space-6) var(--fs-space-5);
    }
    mat-icon { font-size: 40px; width: 40px; height: 40px; color: var(--fs-text-subtle); }
    h2 { font-size: var(--fs-text-lg); }
    p { margin: 0; max-width: 460px; color: var(--fs-text-muted); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoon {
  readonly title = input('Módulo');
  readonly prd = input('');
  readonly stage = input(0);
}
