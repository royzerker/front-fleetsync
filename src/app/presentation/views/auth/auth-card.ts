import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Contenedor de las pantallas públicas (login, registro, restablecer). */
@Component({
  selector: 'fs-auth-card',
  imports: [MatIconModule],
  template: `
    <main class="page">
      <section class="card fs-card" [attr.aria-labelledby]="'auth-title'">
        <div class="brand">
          <span class="mark" aria-hidden="true"><mat-icon>local_shipping</mat-icon></span>
          <span class="name">FleetSync</span>
        </div>
        <h1 id="auth-title">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
        <ng-content />
      </section>
      <p class="footer">Gestión integral de flotas vehiculares</p>
    </main>
  `,
  styles: `
    .page {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--fs-space-5) var(--fs-space-4);
      background:
        radial-gradient(1200px 500px at 50% -10%, var(--fs-primary-soft), transparent 70%),
        var(--fs-bg);
    }
    .card {
      width: 100%;
      max-width: var(--auth-card-width, 420px);
      padding: var(--fs-space-6) var(--fs-space-5);
      box-shadow: var(--fs-shadow-md);
    }
    .brand { display: flex; align-items: center; gap: var(--fs-space-2); margin-bottom: var(--fs-space-5); }
    .mark {
      display: grid; place-items: center; width: 36px; height: 36px;
      border-radius: var(--fs-radius-sm); background: var(--fs-navy-900); color: #fff;
    }
    .name { font-family: var(--fs-font-heading); font-weight: 600; font-size: var(--fs-text-lg); }
    h1 { font-size: var(--fs-text-xl); }
    .subtitle { margin: var(--fs-space-1) 0 var(--fs-space-5); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .footer { margin-top: var(--fs-space-5); color: var(--fs-text-subtle); font-size: var(--fs-text-xs); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCard {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
