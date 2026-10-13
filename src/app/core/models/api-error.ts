import { HttpErrorResponse } from '@angular/common/http';

import { FieldViolation, ProblemDetail } from './api.models';

/**
 * Error normalizado de la API. Todos los servicios exponen este tipo para que
 * las vistas muestren mensajes coherentes (texto en español del backend).
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail: string,
    readonly fieldErrors: FieldViolation[] = [],
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(detail);
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) {
      return error;
    }
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new ApiError(0, 'NETWORK_ERROR', 'No se pudo conectar con el servidor. Revisa tu conexión.');
      }
      const body = (typeof error.error === 'object' && error.error) as ProblemDetail | null;
      const retryAfter = Number(error.headers?.get('Retry-After'));
      return new ApiError(
        error.status,
        body?.code ?? `HTTP_${error.status}`,
        body?.detail ?? defaultMessage(error.status),
        body?.errors ?? [],
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
      );
    }
    return new ApiError(-1, 'UNKNOWN_ERROR', 'Ocurrió un error inesperado.');
  }
}

function defaultMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Tu sesión expiró. Inicia sesión nuevamente.';
    case 403:
      return 'No tienes permiso para realizar esta operación.';
    case 404:
      return 'El recurso solicitado no existe.';
    case 429:
      return 'Demasiadas solicitudes. Inténtalo de nuevo en unos segundos.';
    default:
      return status >= 500 ? 'Ocurrió un error en el servidor. Inténtalo más tarde.' : 'La solicitud no es válida.';
  }
}
