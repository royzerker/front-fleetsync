import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { ApiError } from '../models/api-error';
import { NotificationService } from '../services/notification.service';

/**
 * Notificaciones globales para errores que la vista no puede resolver: sin
 * conexión, sin permiso, rate limit y errores del servidor. Los 400/409/422 los
 * maneja cada formulario junto a sus campos. El error se propaga siempre.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const notifications = inject(NotificationService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && shouldNotify(error.status)) {
        notifications.error(ApiError.from(error).detail);
      }
      return throwError(() => error);
    }),
  );
};

function shouldNotify(status: number): boolean {
  return status === 0 || status === 403 || status === 429 || status >= 500;
}
