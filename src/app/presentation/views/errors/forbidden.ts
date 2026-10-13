import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'fs-forbidden',
  imports: [MatButtonModule, RouterLink],
  template: `
    <main class="page">
      <p class="code">403</p>
      <h1>No tienes acceso a esta sección</h1>
      <p class="text">Si necesitas acceso, solicítalo al administrador del sistema.</p>
      <a mat-flat-button [routerLink]="home()">Volver al inicio</a>
    </main>
  `,
  styleUrl: './error-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Forbidden {
  private readonly auth = inject(AuthService);
  protected home(): string {
    return this.auth.isAuthenticated() ? this.auth.homeRoute() : '/login';
  }
}
