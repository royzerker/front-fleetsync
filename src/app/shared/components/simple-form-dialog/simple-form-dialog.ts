import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import { applyServerErrors, controlError } from '../../forms/form-errors';

export interface SimpleField {
  key: string;
  label: string;
  value?: string | null;
  required?: boolean;
  maxLength?: number;
  pattern?: RegExp;
  patternMessage?: string;
  uppercase?: boolean;
  hint?: string;
}

export interface SimpleFormDialogData {
  title: string;
  submitLabel?: string;
  fields: SimpleField[];
  /** Guarda los valores; los errores del backend se muestran en el diálogo. */
  save: (values: Record<string, string>) => Observable<unknown>;
}

/**
 * Diálogo de alta/edición para entidades pequeñas (marca, modelo, categoría).
 * Cierra con `true` al guardar correctamente.
 */
@Component({
  selector: 'fs-simple-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @for (field of data.fields; track field.key) {
          <mat-form-field>
            <mat-label>{{ field.label }}</mat-label>
            <input matInput [formControlName]="field.key" [class.uppercase]="field.uppercase" [attr.maxlength]="field.maxLength ?? null" />
            @if (field.hint) {
              <mat-hint>{{ field.hint }}</mat-hint>
            }
            <mat-error>{{ error(field) }}</mat-error>
          </mat-form-field>
        }
        @if (generalError()) {
          <p class="form-error" role="alert">{{ generalError() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="saving()">
          @if (saving()) {
            <mat-spinner diameter="18" />
          } @else {
            {{ data.submitLabel ?? 'Guardar' }}
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field { width: 100%; margin-bottom: var(--fs-space-2); }
    .uppercase { text-transform: uppercase; }
    .form-error { margin: 0; color: var(--fs-danger); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimpleFormDialog {
  private readonly dialogRef = inject(MatDialogRef<SimpleFormDialog>);
  protected readonly data = inject<SimpleFormDialogData>(MAT_DIALOG_DATA);
  protected readonly saving = signal(false);
  protected readonly generalError = signal('');

  protected readonly form = new FormGroup(
    Object.fromEntries(
      this.data.fields.map((field) => {
        const validators: ValidatorFn[] = [];
        if (field.required) validators.push(Validators.required);
        if (field.maxLength) validators.push(Validators.maxLength(field.maxLength));
        if (field.pattern) validators.push(Validators.pattern(field.pattern));
        return [field.key, new FormControl(field.value ?? '', { nonNullable: true, validators })];
      }),
    ),
  );

  protected error(field: SimpleField): string {
    const control = this.form.get(field.key);
    if (control?.hasError('pattern') && field.patternMessage) {
      return field.patternMessage;
    }
    return controlError(control, field.label);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values: Record<string, string> = {};
    for (const field of this.data.fields) {
      const raw = String(this.form.get(field.key)?.value ?? '').trim();
      values[field.key] = field.uppercase ? raw.toUpperCase() : raw;
    }
    this.saving.set(true);
    this.generalError.set('');
    this.data.save(values).subscribe({
      next: () => this.dialogRef.close(true),
      error: (error: ApiError) => {
        this.saving.set(false);
        const unmatched = applyServerErrors(this.form, error);
        this.generalError.set(unmatched.join(' ') || (error.fieldErrors.length ? '' : error.detail));
      },
    });
  }
}
