import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'fs-not-found',
  imports: [MatButtonModule, RouterLink],
  template: `
    <main class="page">
      <p class="code">404</p>
      <h1>Página no encontrada</h1>
      <p class="text">La dirección que buscas no existe o fue movida.</p>
      <a mat-flat-button [routerLink]="home()">Volver al inicio</a>
    </main>
  `,
  styleUrl: './error-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {
  private readonly auth = inject(AuthService);
  protected home(): string {
    return this.auth.isAuthenticated() ? this.auth.homeRoute() : '/login';
  }
}
