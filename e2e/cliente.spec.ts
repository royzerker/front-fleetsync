import { expect, test } from '@playwright/test';

import { dateFromToday, uniqueDni } from './support';

/** CLIENTE: registro → licencia en el perfil → solicitud de alquiler → cancelación (no deja reservas activas). */
test('un cliente nuevo se registra, solicita un alquiler y lo cancela', async ({ page }) => {
  const stamp = Date.now();
  const password = `Clave${stamp}`;

  await page.goto('/registro');
  await page.locator('input[formcontrolname=documentNumber]').fill(uniqueDni());
  await page.locator('input[formcontrolname=fullName]').fill('Cliente E2E Prueba');
  await page.locator('input[formcontrolname=email]').fill(`e2e.${stamp}@mail.com`);
  await page.locator('input[formcontrolname=phone]').fill('987654321');
  await page.locator('input[formcontrolname=password]').fill(password);
  await page.locator('input[formcontrolname=passwordConfirmation]').fill(password);
  await page.locator('button[type=submit]').click();
  // El primer registro tras arrancar el backend puede tardar (BCrypt y JIT en frío).
  await expect(page).toHaveURL(/\/portal/, { timeout: 30_000 });

  // La licencia es obligatoria antes de la primera solicitud (RN-02-04).
  await page.goto('/portal/perfil');
  await page.locator('input[formcontrolname=driverLicenseNumber]').fill(`Q${String(stamp).slice(-8)}`);
  await page.locator('input[formcontrolname=driverLicenseExpiry]').fill(dateFromToday(700));
  await page.locator('input[formcontrolname=driverLicenseExpiry]').blur();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Perfil actualizado')).toBeVisible();

  await page.goto('/portal/catalogo');
  await page.locator('a.card').first().click();
  await page.getByRole('link', { name: 'Solicitar alquiler' }).click();
  await page.locator('input[formcontrolname=startDate]').fill(dateFromToday(3));
  await page.locator('input[formcontrolname=endDate]').fill(dateFromToday(5));
  await page.locator('input[formcontrolname=endDate]').blur();
  const submit = page.getByRole('button', { name: 'Enviar solicitud' });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText(/Solicitud CTR-\d{4}-\d+ enviada/)).toBeVisible();

  await page.goto('/portal/mis-autos');
  const card = page.locator('button.card').first();
  await expect(card).toContainText('En revisión');
  await card.click();
  await page.getByRole('button', { name: 'Cancelar solicitud' }).click();
  const dialog = page.locator('mat-dialog-container').last();
  await dialog.locator('input, textarea').first().fill('Prueba automatizada E2E');
  await dialog.getByRole('button', { name: 'Cancelar solicitud' }).click();
  await expect(page.getByText('Solicitud cancelada')).toBeVisible();
});
