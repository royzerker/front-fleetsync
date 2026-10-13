import { expect, test } from '@playwright/test';

import { login } from './support';

/** FINANZAS: registra un pago, lo anula (la factura queda como estaba) y exporta el reporte de morosos. */
test('finanzas registra y anula un pago y exporta morosos', async ({ page }) => {
  await login(page, 'finanzas@fleetsync.com');
  await page.goto('/facturacion/facturas');
  await page.getByPlaceholder('N° de comprobante, contrato o cliente').fill('889');
  await page.locator('tr.mat-mdc-row').filter({ hasText: 'B001-00000889' }).first().click();
  await expect(page).toHaveURL(/\/facturacion\/facturas\/.+/);
  const invoiceUrl = page.url();

  await page.getByRole('link', { name: /Registrar pago/ }).or(page.getByRole('button', { name: /Registrar pago/ })).first().click();
  await page.locator('input[formcontrolname=amount]').fill('10');
  await page.locator('mat-select[formcontrolname=paymentMethod]').click();
  await page.getByRole('option', { name: 'Efectivo' }).click();
  await page.locator('button[type=submit]').click();
  await expect(page.getByText(/Pago registrado: recibo REC-\d+/)).toBeVisible();

  // Anular el pago recién registrado desde la factura.
  await page.goto(invoiceUrl);
  const row = page.locator('tr.mat-mdc-row').filter({ hasText: '10.00' }).filter({ has: page.getByRole('button', { name: 'Anular' }) }).last();
  await row.getByRole('button', { name: 'Anular' }).click();
  const dialog = page.locator('mat-dialog-container').last();
  await dialog.locator('input, textarea').first().fill('Prueba automatizada E2E');
  await dialog.getByRole('button', { name: 'Anular' }).click();
  await expect(page.getByText(/Pago REC-\d+ anulado/)).toBeVisible();

  await page.goto('/reportes/morosos');
  await expect(page.getByText('Jorge Salas')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/^morosos-.*\.csv$/);
});
