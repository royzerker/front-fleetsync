import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { DocumentType } from '../../core/models/api.models';

/**
 * Validadores espejo de las reglas del backend (RN-01-02, RN-02-01, RN-02-06).
 * Dan feedback inmediato; el backend sigue siendo la autoridad.
 */
export class FsValidators {
  /** 8 a 72 caracteres, al menos una letra y un número. */
  static password(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value as string | null;
      if (!value) {
        return null;
      }
      return /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(value) ? null : { password: true };
    };
  }

  /** Celular peruano de 9 dígitos, opcionalmente con +51. Vacío es válido. */
  static peruvianPhone(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = (control.value as string | null)?.trim();
      if (!value) {
        return null;
      }
      return /^(\+51 ?)?9\d{2} ?\d{3} ?\d{3}$/.test(value) ? null : { phone: true };
    };
  }

  /** Número de documento según el tipo indicado en otro control del mismo grupo. */
  static documentNumber(typeControlName: string): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = (control.value as string | null)?.trim();
      const type = control.parent?.get(typeControlName)?.value as DocumentType | undefined;
      if (!value || !type) {
        return null;
      }
      return DOCUMENT_PATTERNS[type].test(value) ? null : { document: { type } };
    };
  }

  /** Valida que dos controles del grupo coincidan (contraseña y confirmación). */
  static matchFields(field: string, confirmation: string): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const a = group.get(field)?.value;
      const b = group.get(confirmation)?.value;
      return a && b && a !== b ? { mismatch: true } : null;
    };
  }
}

const DOCUMENT_PATTERNS: Record<DocumentType, RegExp> = {
  DNI: /^\d{8}$/,
  RUC: /^(10|20)\d{9}$/,
  CE: /^[A-Za-z0-9]{9,12}$/,
  PASAPORTE: /^[A-Za-z0-9]{6,12}$/,
};

export const DOCUMENT_HINTS: Record<DocumentType, string> = {
  DNI: 'El DNI debe tener 8 dígitos',
  RUC: 'El RUC debe tener 11 dígitos y empezar con 10 o 20',
  CE: 'El carné de extranjería debe tener de 9 a 12 caracteres alfanuméricos',
  PASAPORTE: 'El pasaporte debe tener de 6 a 12 caracteres alfanuméricos',
};
