import { defineConfig, devices } from '@playwright/test'

// Puerto configurable (PUERTO_E2E) para poder correr las pruebas de varias ramas a la vez sin que
// una reutilice el servidor (y el build) de otra.
// (process existe al correr en Node; se declara aquí para no instalar @types/node solo por esto).
declare const process: { env: Record<string, string | undefined> }
const PUERTO = Number(process.env.PUERTO_E2E ?? 4173)

// Pruebas de punta a punta sobre la app compilada. Supabase se simula en tests/e2e/simulador.ts:
// nunca se toca la base real.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
    serviceWorkers: 'block', // el service worker saltaría la simulación de red
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PUERTO} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PUERTO}`,
    // En CI siempre se construye de cero; en local se reutiliza el servidor si ya está corriendo.
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
