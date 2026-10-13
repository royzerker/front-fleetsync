import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

import { PasswordResetLink, UserSummary } from '../../../../core/models/admin.models';
import { LimaDatePipe } from '../../../../shared/pipes/lima-date.pipe';

/**
 * Muestra una única vez el enlace de restablecimiento (PRD-01 HU-01-08) para
 * enviarlo al usuario por el canal habitual de la empresa.
 */
@Component({
  selector: 'fs-reset-link-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule, LimaDatePipe],
  template: `
    <h2 mat-dialog-title>Enlace de restablecimiento</h2>
    <mat-dialog-content>
      <p>Envía este enlace a <strong>{{ data.user.fullName }}</strong>. Solo puede usarse una vez.</p>
      <div class="link-box">
        <code>{{ data.link.resetUrl }}</code>
        <button mat-icon-button type="button" (click)="copy()" [attr.aria-label]="copied() ? 'Enlace copiado' : 'Copiar enlace'">
          <mat-icon>{{ copied() ? 'check' : 'content_copy' }}</mat-icon>
        </button>
      </div>
      <p class="expires">
        <mat-icon aria-hidden="true">schedule</mat-icon>
        Vence el {{ data.link.expiresAt | limaDate: 'datetime' }}. Al cerrar esta ventana no podrás volver a verlo.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button type="button" mat-dialog-close>Listo</button>
    </mat-dialog-actions>
  `,
  styles: `
    p { margin: 0 0 var(--fs-space-3); }
    .link-box {
      display: flex; align-items: center; gap: var(--fs-space-2);
      padding: var(--fs-space-2) var(--fs-space-2) var(--fs-space-2) var(--fs-space-3);
      border: 1px solid var(--fs-border); border-radius: var(--fs-radius-sm); background: var(--fs-surface-muted);
    }
    code { flex: 1; overflow-wrap: anywhere; font-size: var(--fs-text-sm); }
    .expires { display: flex; gap: var(--fs-space-2); align-items: center; margin-top: var(--fs-space-3); color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
    .expires mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetLinkDialog {
  private readonly clipboard = inject(Clipboard);
  protected readonly data = inject<{ link: PasswordResetLink; user: UserSummary }>(MAT_DIALOG_DATA);
  protected readonly copied = signal(false);

  protected copy(): void {
    this.copied.set(this.clipboard.copy(this.data.link.resetUrl));
  }
}
