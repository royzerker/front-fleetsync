import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/** Mensajes breves al usuario (snackbar). Los errores de formulario se muestran junto al campo. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 4000, panelClass: 'fs-snack-success' });
  }

  error(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 6000, panelClass: 'fs-snack-error' });
  }

  info(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 4000 });
  }
}
