import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Encabezado de vista: título, descripción y acciones (`<ng-content>`). */
@Component({
  selector: 'fs-page-header',
  template: `
    <header class="header">
      <div class="titles">
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--fs-space-3);
      margin-bottom: var(--fs-space-5);
    }
    h1 { font-size: var(--fs-text-xl); }
    .subtitle { margin: var(--fs-space-1) 0 0; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .actions { display: flex; gap: var(--fs-space-2); flex-wrap: wrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
