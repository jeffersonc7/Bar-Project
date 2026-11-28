import { expect, test } from '@playwright/test'
import vercel from '../../vercel.json' with { type: 'json' }
import { simularSupabase } from './simulador'

// El servidor de pruebas (vite preview) no manda las cabeceras de producción: se las pone la prueba a la
// página, con la misma CSP de vercel.json, y se comprueba que la app no provoca ninguna violación.
const csp = (vercel.headers.flatMap((g) => g.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '')
  .replace('upgrade-insecure-requests', '') // la prueba corre en http://127.0.0.1

test('con la CSP de producción la app funciona sin violaciones (panel, filtros, registrar, gráficos)', async ({ page }) => {
  expect(csp).toContain("script-src 'self'")
  await page.addInitScript(() => {
    const w = window as unknown as { __violaciones: string[] }
    w.__violaciones = []
    document.addEventListener('securitypolicyviolation', (e) => w.__violaciones.push(`${e.violatedDirective} ${e.blockedURI}`))
  })
  await simularSupabase(page)
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const respuesta = await route.fetch()
    return route.fulfill({ response: respuesta, headers: { ...respuesta.headers(), 'content-security-policy': csp } })
  })

  await page.goto('/')
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await expect(page.locator('.recharts-surface').first()).toBeVisible()

  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  const ingreso = page.getByRole('dialog', { name: 'Registra en la caja' })
  await ingreso.getByRole('radiogroup', { name: '¿Quién eres?' }).getByText('Viviana', { exact: true }).click()
  await ingreso.getByLabel('Clave del bar').fill('1234')
  await ingreso.getByRole('button', { name: 'Continuar' }).click()
  const registrar = page.getByRole('dialog', { name: 'Registrar' })
  await expect(registrar).toBeVisible()
  await registrar.getByLabel('Monto vendido').fill('12')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar esta venta?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado. Ya está en el sistema.')).toBeVisible()

  expect(await page.evaluate(() => (window as unknown as { __violaciones: string[] }).__violaciones)).toEqual([])

  // Control: la prueba sí detecta violaciones (una petición a un sitio no permitido debe quedar registrada).
  await page.evaluate(() => fetch('https://ejemplo.invalid/x').catch(() => {}))
  const registradas = await page.evaluate(() => (window as unknown as { __violaciones: string[] }).__violaciones)
  expect(registradas).toHaveLength(1)
  expect(registradas[0]).toContain('connect-src')
})
