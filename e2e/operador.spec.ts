import { expect, test } from '@playwright/test';

import { login } from './support';

/** OPERADOR: dashboard en vivo, monitoreo, contrato con SLA y calendario de mantenimiento (solo lectura). */
test('el operador recorre la operación diaria', async ({ page }) => {
  await login(page, 'operador@fleetsync.com');
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText('Tasa de ocupación')).toBeVisible();
  await expect(page.getByText('En vivo')).toBeVisible();
  await expect(page.locator('.kpi').filter({ hasText: 'Mantenimientos' })).toBeVisible();

  await page.getByRole('link', { name: 'Monitoreo' }).click();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('.fs-marker').first()).toBeVisible();

  await page.goto('/contratos');
  await page.getByText('CTR-2026-001042').first().click();
  await expect(page.getByRole('heading', { name: 'Contrato CTR-2026-001042' })).toBeVisible();
  await expect(page.getByText('Niveles de servicio (SLA)')).toBeVisible();
  await expect(page.getByText(/Disponibilidad del vehículo ≥ 95 %/)).toBeVisible();

  await page.goto('/flota/mantenimientos');
  await page.locator('mat-button-toggle').filter({ hasText: 'Calendario' }).click();
  await expect(page.locator('.calendar .day').first()).toBeVisible();
});
