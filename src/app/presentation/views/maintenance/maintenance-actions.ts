import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, filter, map } from 'rxjs';

import { Maintenance } from '../../../core/models/maintenance.models';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';
import { SimpleFormDialog, SimpleFormDialogData } from '../../../shared/components/simple-form-dialog/simple-form-dialog';
import { MaintenanceCompleteDialog } from './maintenance-complete-dialog';
import { MaintenanceFormData, MaintenanceFormDialog } from './maintenance-form-dialog';

/**
 * Acciones de mantenimiento con sus diálogos (PRD-05 HU-05-01 a 05-04). La usan la
 * vista de mantenimientos y el detalle del vehículo. Cada método emite cuando hubo cambios.
 */
@Injectable({ providedIn: 'root' })
export class MaintenanceActions {
  private readonly dialog = inject(MatDialog);
  private readonly maintenance = inject(MaintenanceService);
  private readonly notifications = inject(NotificationService);

  schedule(data: MaintenanceFormData = {}): Observable<Maintenance> {
    return this.dialog
      .open(MaintenanceFormDialog, { data, width: '600px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter((m): m is Maintenance => !!m));
  }

  edit(maintenance: Maintenance): Observable<Maintenance> {
    return this.schedule({ maintenance });
  }

  start(m: Maintenance): Observable<boolean> {
    const data: SimpleFormDialogData = {
      title: `Iniciar mantenimiento de ${m.plate}`,
      submitLabel: 'Iniciar',
      fields: [{
        key: 'mileageKm',
        label: 'Kilometraje de ingreso (opcional)',
        pattern: /^\d{0,7}$/,
        patternMessage: 'Solo números',
        hint: 'Vacío = kilometraje actual del vehículo. El vehículo pasará a Mantenimiento.',
      }],
      save: (values) => this.maintenance.start(m.id, values['mileageKm'] ? Number(values['mileageKm']) : null),
    };
    return this.dialog
      .open(SimpleFormDialog, { data, width: '460px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        map(() => {
          this.notifications.success(`${m.plate} pasó a mantenimiento`);
          return true;
        }),
      );
  }

  complete(maintenance: Maintenance): Observable<Maintenance> {
    return this.dialog
      .open(MaintenanceCompleteDialog, { data: { maintenance }, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter((m): m is Maintenance => !!m));
  }

  cancel(m: Maintenance): Observable<boolean> {
    const data: SimpleFormDialogData = {
      title: 'Cancelar mantenimiento',
      submitLabel: 'Cancelar mantenimiento',
      fields: [{ key: 'reason', label: 'Motivo', required: true, maxLength: 200, hint: `${m.plate} · ${m.scheduledDate}` }],
      save: (values) => this.maintenance.cancel(m.id, values['reason'].trim()),
    };
    return this.dialog
      .open(SimpleFormDialog, { data, width: '460px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        map(() => {
          this.notifications.success('Mantenimiento cancelado');
          return true;
        }),
      );
  }
}
