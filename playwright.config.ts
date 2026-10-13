import { defineConfig } from '@playwright/test';

/**
 * Pruebas end-to-end del flujo principal (PLAN etapa 12) contra una instancia en marcha
 * con los datos demo: `npm start` + backend (perfil dev) o Docker con APP_PROFILE=dev.
 * Usa el Edge/Chrome instalado (sin descargar navegadores).
 *   E2E_BASE_URL (por defecto http://localhost:4200), E2E_PASSWORD (= SEED_DEFAULT_PASSWORD)
 *   y E2E_CHANNEL (msedge por defecto; chrome en Linux/macOS).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4200',
    channel: process.env['E2E_CHANNEL'] ?? 'msedge',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
