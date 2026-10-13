import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

const DAY_MONTH_YEAR = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;

@Injectable()
export class FsDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const match = DAY_MONTH_YEAR.exec(value.trim());
      if (match) {
        const [, d, m, y] = match;
        const year = y.length === 2 ? 2000 + Number(y) : Number(y);
        const date = new Date(year, Number(m) - 1, Number(d));
        const valid = date.getFullYear() === year && date.getMonth() === Number(m) - 1 && date.getDate() === Number(d);
        return valid ? date : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }
}
