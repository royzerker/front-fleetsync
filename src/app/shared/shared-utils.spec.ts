import { FormControl, FormGroup } from '@angular/forms';

import { ApiError } from '../core/models/api-error';
import { applyServerErrors, controlError } from './forms/form-errors';
import { FsValidators } from './forms/validators';
import { LimaDatePipe } from './pipes/lima-date.pipe';
import { PenCurrencyPipe } from './pipes/pen-currency.pipe';

describe('PenCurrencyPipe', () => {
  const pipe = new PenCurrencyPipe();

  it('formatea soles con dos decimales', () => {
    expect(pipe.transform(1680).replace(/\s/g, ' ')).toBe('S/ 1,680.00');
    expect(pipe.transform('3540.5').replace(/\s/g, ' ')).toBe('S/ 3,540.50');
  });

  it('muestra guion para valores vacíos', () => {
    expect(pipe.transform(null)).toBe('—');
  });
});

describe('LimaDatePipe', () => {
  const pipe = new LimaDatePipe();

  it('no desplaza las fechas sin hora', () => {
    expect(pipe.transform('2026-10-08')).toBe('08/10/2026');
  });

  it('convierte instantes UTC a la hora de Lima', () => {
    expect(pipe.transform('2026-10-08T03:30:00Z', 'datetime')).toContain('07/10/2026');
  });
});

describe('FsValidators', () => {
  it('password exige letras y números', () => {
    const validator = FsValidators.password();
    expect(validator(new FormControl('Clave2026'))).toBeNull();
    expect(validator(new FormControl('solamenteletras'))).toEqual({ password: true });
  });

  it('peruvianPhone acepta celulares con o sin +51', () => {
    const validator = FsValidators.peruvianPhone();
    expect(validator(new FormControl('+51 987 654 321'))).toBeNull();
    expect(validator(new FormControl('987654321'))).toBeNull();
    expect(validator(new FormControl('12345'))).toEqual({ phone: true });
    expect(validator(new FormControl(''))).toBeNull();
  });

  it('documentNumber valida según el tipo elegido', () => {
    const form = new FormGroup({
      documentType: new FormControl('DNI'),
      documentNumber: new FormControl('123', FsValidators.documentNumber('documentType')),
    });
    // Al construir el grupo el control aún no tiene padre; se revalida al cambiar valores (como en el registro).
    form.controls.documentNumber.updateValueAndValidity();
    expect(form.controls.documentNumber.hasError('document')).toBe(true);

    form.controls.documentType.setValue('PASAPORTE');
    form.controls.documentNumber.setValue('AB123456');
    expect(form.controls.documentNumber.valid).toBe(true);
  });
});

describe('form-errors', () => {
  it('ubica los errores del backend en sus campos', () => {
    const form = new FormGroup({ email: new FormControl('x') });
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Datos inválidos', [
      { field: 'email', message: 'Correo inválido' },
      { field: 'otro', message: 'Mensaje general' },
    ]);

    const unmatched = applyServerErrors(form, error);

    expect(controlError(form.controls.email)).toBe('Correo inválido');
    expect(unmatched).toEqual(['Mensaje general']);
  });
});
