import { AbstractControl, FormGroup } from '@angular/forms';

import { ApiError } from '../../core/models/api-error';
import { DOCUMENT_HINTS } from './validators';

/** Mensaje en español para el primer error de un control (para `<mat-error>`). */
export function controlError(control: AbstractControl | null, label = 'Este campo'): string {
  const errors = control?.errors;
  if (!errors) {
    return '';
  }
  if (errors['server']) return errors['server'] as string;
  if (errors['required']) return `Completa ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  if (errors['email']) return 'Ingresa un correo electrónico válido';
  if (errors['maxlength']) return `Máximo ${errors['maxlength'].requiredLength} caracteres`;
  if (errors['minlength']) return `Mínimo ${errors['minlength'].requiredLength} caracteres`;
  if (errors['password']) return 'Entre 8 y 72 caracteres, con al menos una letra y un número';
  if (errors['phone']) return 'Celular peruano de 9 dígitos (opcionalmente con +51)';
  if (errors['min']) return `Mínimo ${errors['min'].min}`;
  if (errors['max']) return `Máximo ${errors['max'].max}`;
  if (errors['document']) return DOCUMENT_HINTS[errors['document'].type as keyof typeof DOCUMENT_HINTS];
  return 'Valor inválido';
}

/**
 * Coloca los errores de validación del backend (`ProblemDetail.errors`) en los
 * controles correspondientes. Devuelve los mensajes que no corresponden a
 * ningún control para mostrarlos de forma general.
 */
export function applyServerErrors(form: FormGroup, error: ApiError): string[] {
  const unmatched: string[] = [];
  for (const violation of error.fieldErrors) {
    const control = form.get(violation.field);
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), server: violation.message });
      control.markAsTouched();
    } else {
      unmatched.push(violation.message);
    }
  }
  return unmatched;
}
