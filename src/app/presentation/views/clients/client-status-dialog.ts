import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ApiError } from '../../../core/models/api-error';
import { CLIENT_STATUS_LABELS, Client, ClientStatus, ClientSummary } from '../../../core/models/client.models';
import { ClientService } from '../../../core/services/client.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { controlError } from '../../../shared/forms/form-errors';

/** Qué significa cada estado para el cliente (HU-02-04). */
const STATUS_EFFECTS: Record<ClientStatus, string> = {
  ACTIVO: 'Podrá solicitar y recibir alquileres nuevamente.',
  BLOQUEADO: 'No podrá solicitar ni recibir nuevos alquileres. Sus contratos vigentes continúan y conserva su acceso al portal.',
  INACTIVO: 'Igual que bloqueado y además deja de aparecer en la búsqueda por defecto. Requiere que no tenga contratos abiertos.',
};

const STATUS_PHRASES: Record<ClientStatus, string> = {
  ACTIVO: 'quedó activo',
  BLOQUEADO: 'quedó bloqueado',
  INACTIVO: 'quedó inactivo',
};

export interface ClientStatusDialogData {
  client: Pick<ClientSummary | Client, 'id' | 'fullName' | 'documentType' | 'documentNumber' | 'status'>;
  /** Estado sugerido al abrir (ej. desde la acción "Bloquear"). */
  target?: ClientStatus;
}

/** Bloquear, desbloquear o inactivar un cliente con motivo obligatorio (PRD-02 HU-02-04). */
@Component({
  selector: 'fs-client-status-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    StatusBadge,
  ],
  template: `
    <h2 mat-dialog-title>Cambiar estado del cliente</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="current">
          <span>
            <strong>{{ client.fullName }}</strong>
            <span class="doc">{{ client.documentType }} {{ client.documentNumber }}</span>
          </span>
          <span class="current-status">Actual: <fs-status-badge [status]="client.status" /></span>
        </div>

        <p class="label" id="client-status-label">Nuevo estado</p>
        <mat-button-toggle-group formControlName="status" aria-labelledby="client-status-label" class="statuses">
          @for (code of statuses; track code) {
            <mat-button-toggle [value]="code" [disabled]="code === client.status">{{ labels[code] }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
        @if (effect()) {
          <p class="effect">{{ effect() }}</p>
        }

        <mat-form-field class="reason">
          <mat-label>Motivo</mat-label>
          <textarea matInput formControlName="reason" rows="3" maxlength="200" placeholder="Ej. Deuda pendiente por daños al vehículo"></textarea>
          <mat-hint align="end">{{ form.controls.reason.value.length }}/200</mat-hint>
          <mat-error>{{ reasonError() }}</mat-error>
        </mat-form-field>

        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving() || form.invalid">
          @if (saving()) {
            <mat-spinner diameter="18" />
          } @else {
            Cambiar estado
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .current {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--fs-space-2);
      padding: var(--fs-space-3); border: 1px solid var(--fs-border); border-radius: var(--fs-radius-sm);
      background: var(--fs-surface-muted); margin-bottom: var(--fs-space-4);
    }
    .doc { margin-left: var(--fs-space-2); color: var(--fs-text-muted); font-variant-numeric: tabular-nums; }
    .current-status { display: inline-flex; gap: var(--fs-space-2); align-items: center; font-size: var(--fs-text-sm); color: var(--fs-text-muted); }
    .label { margin: 0 0 var(--fs-space-2); font-size: var(--fs-text-sm); color: var(--fs-text-muted); }
    .statuses { display: flex; flex-wrap: wrap; }
    .statuses mat-button-toggle { flex: 1 1 auto; }
    .effect { margin: var(--fs-space-2) 0 var(--fs-space-4); font-size: var(--fs-text-sm); color: var(--fs-text-muted); }
    .reason { width: 100%; margin-top: var(--fs-space-3); }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientStatusDialog {
  private readonly clients = inject(ClientService);
  private readonly notifications = inject(NotificationService);
  private readonly dialogRef = inject(MatDialogRef<ClientStatusDialog, Client>);
  private readonly data = inject<ClientStatusDialogData>(MAT_DIALOG_DATA);
  protected readonly client = this.data.client;

  protected readonly labels = CLIENT_STATUS_LABELS;
  protected readonly statuses = Object.keys(CLIENT_STATUS_LABELS) as ClientStatus[];
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    status: [(this.data.target ?? null) as ClientStatus | null, Validators.required],
    reason: ['', [Validators.required, Validators.maxLength(200)]],
  });

  private readonly selected = toSignal(this.form.controls.status.valueChanges, {
    initialValue: this.form.controls.status.value,
  });
  protected readonly effect = computed(() => {
    const status = this.selected();
    return status ? STATUS_EFFECTS[status] : '';
  });

  protected reasonError(): string {
    return controlError(this.form.controls.reason, 'El motivo');
  }

  protected submit(): void {
    const { status, reason } = this.form.getRawValue();
    if (this.form.invalid || !status) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.clients.changeStatus(this.client.id, status, reason.trim()).subscribe({
      next: (client) => {
        this.notifications.success(`${client.fullName} ${STATUS_PHRASES[status]}`);
        this.dialogRef.close(client);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.errorMessage.set(error.detail);
      },
    });
  }
}
