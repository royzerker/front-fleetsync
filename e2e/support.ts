import { Page, expect } from '@playwright/test';

export const PASSWORD = process.env['E2E_PASSWORD'] ?? '';

export async function login(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.locator('input[formcontrolname=email]').fill(email);
  await page.locator('input[formcontrolname=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** dd/mm/aaaa a N días de hoy (lo acepta FsDateAdapter al escribir). */
export function dateFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function uniqueDni(): string {
  return String(10_000_000 + Math.floor(Math.random() * 89_999_999)).slice(0, 8);
}
