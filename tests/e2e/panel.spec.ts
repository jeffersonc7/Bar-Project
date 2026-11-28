import { expect, test, type Page } from '@playwright/test'
import { cierreDePrueba, haceDias, hoyEnBar, movimientoDePrueba, simularSupabase } from './simulador'

const esMovil = (page: Page) => (page.viewportSize()?.width ?? 1280) < 1024
const llamadasA = <T extends { fn: string }>(estado: { llamadas: T[] }, fn: string) => estado.llamadas.filter((l) => l.fn === fn)
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

/** "Registrar" sin sesión abre la pantalla de ingreso; con nombre + clave abre el panel de registro. */
async function entrarARegistrar(page: Page, nombre = 'Viviana', clave = '1234') {
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  const ingreso = page.getByRole('dialog', { name: 'Registra en la caja' })
  await ingreso.getByRole('radiogroup', { name: '¿Quién eres?' }).getByText(nombre, { exact: true }).click()
  await ingreso.getByLabel('Clave del bar').fill(clave)
  await ingreso.getByRole('button', { name: 'Continuar' }).click()
  return ingreso
}

async function abrirRegistro(page: Page) {
  await page.goto('/')
  await entrarARegistrar(page)
  const registrar = page.getByRole('dialog', { name: 'Registrar' })
  await expect(registrar).toBeVisible()
  return registrar
}

async function abrirFiltros(page: Page) {
  if (esMovil(page)) {
    await page.getByRole('button', { name: 'Filtros' }).click()
    return page.getByRole('dialog', { name: 'Filtros' })
  }
  return page.getByRole('complementary', { name: 'Filtros' })
}

test('abre directo con los números, sin login', async ({ page }) => {
  const sim = await simularSupabase(page)
  await page.goto('/')
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await expect(page.locator('#resumen')).toContainText('Para tener en cuenta')
  for (const titulo of ['¿En qué se gastó el dinero?', 'Ventas', 'Banco y cierres de caja', 'Historial']) {
    await expect(page.getByRole('heading', { name: titulo, exact: true })).toBeVisible()
  }
  expect(llamadasA(sim, 'panel_publico').length).toBeGreaterThan(0)
  expect(llamadasA(sim, 'resumen_caja')).toHaveLength(0) // sin entrar no se usa ninguna clave
  await expect(page.getByRole('button', { name: 'Anular' })).toHaveCount(0) // anular es modificar: pide sesión
  await sinDesborde(page)
})

test('si los últimos 3 meses están vacíos (cuaderno viejo), abre en "Todo" y no en $0.00', async ({ page }) => {
  await simularSupabase(page, { movimientos: [movimientoDePrueba(1, '2026-02-01', 2, 45.9), movimientoDePrueba(2, '2026-05-29', 1, 100, { vendedor: 'Anahí' })] })
  await page.goto('/')
  await expect(page.locator('#resumen')).toContainText('Todo el historial')
  await expect(page.locator('#resumen')).toContainText('$145.90')
  await expect(page.locator('#resumen')).not.toContainText('−100%')
  await expect(page.locator('#resumen')).not.toContainText('-100%')
})

test('los filtros funcionan sin entrar', async ({ page }) => {
  await simularSupabase(page)
  await page.goto('/')
  await expect(page.locator('#historial')).toContainText('Factura 123')

  let filtros = await abrirFiltros(page)
  await filtros.getByRole('radiogroup', { name: 'Periodo' }).getByText('Todo', { exact: true }).click()
  await filtros.getByRole('switch', { name: 'Solo por revisar' }).click()
  if (esMovil(page)) await filtros.getByRole('button', { name: 'Ver resultados' }).click()
  await expect(page.locator('#historial')).toContainText('Nombre poco legible')
  await expect(page.locator('#historial')).not.toContainText('Factura 123')

  filtros = await abrirFiltros(page)
  await filtros.getByRole('button', { name: 'Limpiar' }).click()
  if (esMovil(page)) await filtros.getByRole('button', { name: 'Ver resultados' }).click()
  await expect(page.locator('#historial')).toContainText('Factura 123')
})

test('registrar pide la clave; con una incorrecta no deja', async ({ page }) => {
  await simularSupabase(page)
  await page.goto('/')
  const ingreso = await entrarARegistrar(page, 'Saidy', '9999')
  await expect(ingreso.getByText(/Clave incorrecta/)).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Registrar' })).toHaveCount(0)
  await ingreso.getByRole('button', { name: 'Volver al panel' }).click()
  await expect(page.locator('#resumen')).toBeVisible()
})

test('registra una venta y la caja se actualiza', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByLabel('Monto vendido').fill('12,50')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  const confirmar = page.getByRole('dialog', { name: '¿Guardar esta venta?' })
  await expect(confirmar).toContainText('$12.50')
  await expect(confirmar).toContainText('Vendió Viviana')
  await confirmar.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado. Ya está en el sistema.')).toBeVisible()
  await expect(registrar.getByLabel('Monto vendido')).toHaveValue('')

  const [llamada] = llamadasA(sim, 'registrar_movimientos')
  expect(llamada?.cuerpo.p_registrado_por).toBe('Viviana')
  expect((llamada?.cuerpo.p_movimientos as Record<string, unknown>[] | undefined)?.[0]).toMatchObject({ monto: 12.5, vendedor: 'Viviana', categoria_id: 1 })

  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await expect(page.locator('#resumen')).toContainText('$254.18')
  await expect(page.getByTitle('Registrando como Viviana')).toBeVisible()
})

test('varios gastos en un envío van juntos y se validan', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Gastos' }).click()
  await registrar.getByLabel('Categoría').first().selectOption({ label: 'Compras (factura)' })
  await registrar.getByLabel('Monto', { exact: true }).first().fill('20')
  await registrar.getByRole('button', { name: 'Agregar otro gasto' }).click()
  await registrar.getByLabel('Categoría').nth(1).selectOption({ label: 'Pagos a personas' })
  await registrar.getByLabel('Monto', { exact: true }).nth(1).fill('2500')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await expect(registrar.getByText(/¿Falta el punto decimal\?/)).toBeVisible()
  await expect(registrar.getByText('Esta categoría necesita una descripción.')).toBeVisible()

  await registrar.getByLabel('Monto', { exact: true }).nth(1).fill('15')
  await registrar.getByLabel('¿A quién se le pagó?').fill('Yaque')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  const confirmar = page.getByRole('dialog', { name: '¿Guardar estos 2 gastos?' })
  await expect(confirmar).toContainText('$35.00')
  await confirmar.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado. Ya está en el sistema.')).toBeVisible()
  const llamadas = llamadasA(sim, 'registrar_movimientos')
  expect(llamadas).toHaveLength(1)
  expect(llamadas[0]?.cuerpo.p_movimientos).toHaveLength(2)
})

test('no deja transferir más de lo que hay en caja', async ({ page }) => {
  await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Banco' }).click()
  await registrar.getByLabel('Monto transferido').fill('300')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await expect(registrar.getByText(/En caja hay \$241\.68/)).toBeVisible()
})

test('sin internet guarda en el equipo y luego envía una sola vez', async ({ page, context }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await context.setOffline(true)
  await registrar.getByLabel('Monto vendido').fill('10')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar esta venta?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado en el celular. Se enviará solo cuando vuelva el internet.')).toBeVisible()
  await expect(registrar.getByText('Por enviar', { exact: true })).toBeVisible()
  expect(llamadasA(sim, 'registrar_movimientos')).toHaveLength(0)

  await context.setOffline(false)
  await expect(registrar.getByText('Por enviar', { exact: true })).toHaveCount(0, { timeout: 15_000 })
  expect(llamadasA(sim, 'registrar_movimientos')).toHaveLength(1)

  // La sincronización automática también refresca el panel (antes esperaba hasta 30 s).
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await expect(page.locator('#resumen')).toContainText('$251.68', { timeout: 10_000 })
  expect(llamadasA(sim, 'panel_publico').length).toBeGreaterThan(1)
})

test('cierre de caja: si no cuadra pide una nota', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cierre' }).click()
  await registrar.getByLabel('Efectivo contado').fill('240')
  await expect(registrar.getByText(/Faltan/)).toContainText('$1.68')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await expect(registrar.getByText('No cuadra: explica qué pasó antes de guardar.')).toBeVisible()
  await registrar.getByLabel('Nota: ¿por qué no cuadra?').fill('Se dio mal un cambio')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar el cierre de caja?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado. Ya está en el sistema.')).toBeVisible()
  expect(llamadasA(sim, 'registrar_cierre_caja')[0]?.cuerpo).toMatchObject({ p_contado: 240, p_nota: 'Se dio mal un cambio' })
})

test('con sesión se puede anular (con clave de administración)', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()

  const historial = page.locator('#historial')
  const fila = esMovil(page) ? historial.locator('li', { hasText: 'Factura 123' }) : historial.locator('tr', { hasText: 'Factura 123' })
  await fila.getByRole('button', { name: 'Anular' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Anular movimiento' })
  await dialogo.getByLabel('Motivo').fill('Registrado dos veces')
  await dialogo.getByLabel('Tu nombre').fill('Efrén')
  await dialogo.getByLabel('Clave de administración').fill('mal')
  await dialogo.getByRole('button', { name: 'Anular movimiento' }).click()
  await expect(dialogo.getByText(/Clave incorrecta/)).toBeVisible()
  await dialogo.getByLabel('Clave de administración').fill('admin-123')
  await dialogo.getByRole('button', { name: 'Anular movimiento' }).click()
  await expect(page.getByText(/Movimiento anulado/)).toBeVisible()
  await expect(fila).toContainText('Anulado por Efrén')
  await expect(page.locator('#resumen')).toContainText('$286.68')
  expect(llamadasA(sim, 'anular_movimiento').at(-1)?.cuerpo).toMatchObject({ p_movimiento_id: 3 })
  // El aviso se apaga solo (antes se quedaba para siempre).
  await expect(page.getByText(/Movimiento anulado/)).toBeHidden({ timeout: 15_000 })
})

test('cerrar sesión: los números siguen a la vista y registrar vuelve a pedir la clave', async ({ page }) => {
  await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Registra en la caja' })).toBeVisible()
})

test('si la Data API está apagada, explica qué hacer', async ({ page }) => {
  await simularSupabase(page, { apiCaida: true })
  await page.goto('/')
  await expect(page.getByText(/falta activar la Data API/).first()).toBeVisible({ timeout: 15_000 })
})

test('en celulares chicos la página no se mueve hacia los lados, ni con la hoja de filtros abierta', async ({ page }) => {
  await simularSupabase(page)
  for (const ancho of [360, 390]) {
    await page.setViewportSize({ width: ancho, height: 800 })
    await page.goto('/')
    await expect(page.locator('#resumen')).toContainText('$241.68')
    await sinDesborde(page)
    await page.getByRole('button', { name: 'Filtros' }).click()
    const hoja = page.getByRole('dialog', { name: 'Filtros' })
    await expect(hoja).toBeVisible()
    await sinDesborde(page)
    await hoja.getByRole('button', { name: 'Ver resultados' }).click()
  }
})

test('el menú marca la sección que se está viendo', async ({ page }) => {
  test.skip(esMovil(page), 'el menú lateral es de escritorio')
  await simularSupabase(page)
  await page.goto('/')
  await expect(page.locator('#gastos')).toBeAttached() // el contenido se descarga aparte
  const nav = page.getByRole('navigation', { name: 'Secciones' })
  await expect(nav.getByRole('button', { name: 'Resumen' })).toHaveAttribute('aria-current', 'true')
  const gastos = nav.getByRole('button', { name: 'En qué se gastó' })
  await gastos.click()
  await expect(gastos).toHaveAttribute('aria-current', 'true')
  await expect(nav.getByRole('button', { name: 'Resumen' })).not.toHaveAttribute('aria-current', 'true')
  const ventas = nav.getByRole('button', { name: 'Ventas' })
  await ventas.click()
  await expect(ventas).toHaveAttribute('aria-current', 'true')
})

test('en la hoja de filtros el periodo elegido queda marcado', async ({ page }) => {
  test.skip(!esMovil(page), 'la hoja de filtros es del celular')
  await simularSupabase(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Filtros' }).click()
  const hoja = page.getByRole('dialog', { name: 'Filtros' })
  await hoja.getByText('6 meses', { exact: true }).click()
  await expect(hoja.getByRole('radio', { name: '6 meses' })).toBeChecked()
})

test('si la clave queda bloqueada un rato, la sesión se conserva y lo registrado se envía después', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  sim.bloqueado = true
  await registrar.getByLabel('Monto vendido').fill('10')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar esta venta?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText(/La clave está bloqueada un rato/)).toBeVisible()
  await expect(registrar.getByText('Por enviar', { exact: true })).toBeVisible() // no se perdió
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await expect(page.getByTitle('Registrando como Viviana')).toBeVisible() // la sesión sigue

  sim.bloqueado = false
  await page.getByRole('button', { name: /por enviar/ }).click()
  await expect.poll(() => sim.movimientos.some((m) => m.monto === 10 && m.id >= 100), { timeout: 15_000 }).toBe(true)
  await expect(page.getByRole('button', { name: /por enviar/ })).toHaveCount(0, { timeout: 15_000 })
})

test('con una clave rechazada de verdad sí se pide entrar de nuevo', async ({ page }) => {
  const sim = await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByLabel('Monto vendido').fill('10')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  const confirmar = page.getByRole('dialog', { name: '¿Guardar esta venta?' })
  await expect(confirmar).toBeVisible()
  sim.clave = 'cambiada'
  await confirmar.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByTitle('Registrando como Viviana')).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Registrar' })).toHaveCount(0)
})

test('Escape mientras se anula no deja el diálogo desincronizado', async ({ page }) => {
  await simularSupabase(page, { retrasoAnularMs: 1500 })
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  const historial = page.locator('#historial')
  const fila = (texto: string) => (esMovil(page) ? historial.locator('li', { hasText: texto }) : historial.locator('tr', { hasText: texto }))

  await fila('Factura 123').getByRole('button', { name: /Anular/ }).click()
  const dialogo = page.getByRole('dialog', { name: 'Anular movimiento' })
  await dialogo.getByLabel('Motivo').fill('Registrado dos veces')
  await dialogo.getByLabel('Tu nombre').fill('Efrén')
  await dialogo.getByLabel('Clave de administración').fill('admin-123')
  await dialogo.getByRole('button', { name: 'Anular movimiento' }).click()
  await expect(dialogo.getByRole('button', { name: 'Anulando…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialogo).toBeVisible() // mientras envía no se cierra
  await expect(page.getByText(/Movimiento anulado/)).toBeVisible()

  // y el botón Anular de otro movimiento vuelve a abrir el diálogo
  await fila('Yaque').getByRole('button', { name: /Anular/ }).click()
  await expect(page.getByRole('dialog', { name: 'Anular movimiento' })).toBeVisible()
})

test('la fecha del formulario vuelve a ser hoy cada vez que se abre', async ({ page }) => {
  await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByLabel('Fecha').fill('2026-10-01')
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(registrar.getByLabel('Fecha')).toHaveValue(hoyEnBar())
})

test('un año tecleado a medias en "Desde" no congela el panel', async ({ page }) => {
  await simularSupabase(page)
  await page.goto('/')
  await expect(page.locator('#historial')).toContainText('Factura 123')
  const filtros = await abrirFiltros(page)
  await filtros.getByRole('radiogroup', { name: 'Periodo' }).getByText('Fechas', { exact: true }).click()
  await filtros.getByLabel('Desde').fill('0002-05-01')
  await filtros.getByLabel('Desde').fill('2026-01-01')
  if (esMovil(page)) await filtros.getByRole('button', { name: 'Ver resultados' }).click()
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await expect(page.locator('#historial')).toContainText('Factura 123')
  // Los dos campos de fecha no dejan cruzarse.
  const f2 = await abrirFiltros(page)
  await expect(f2.getByLabel('Desde')).toHaveAttribute('min', '2026-01-01')
  await expect(f2.getByLabel('Hasta')).toHaveAttribute('min', '2026-01-01')
})

test('si el contenido no se descarga, avisa y deja reintentar', async ({ page }) => {
  await simularSupabase(page)
  let fallar = true
  await page.route(/\/assets\/Contenido-[^/]*\.js/, (route) => (fallar ? route.abort() : route.continue()))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible()
  fallar = false
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.locator('#resumen')).toContainText('$241.68')
})

test('una copia guardada con otra forma, o una sesión dañada, no rompen la pantalla', async ({ page }) => {
  await simularSupabase(page)
  await page.addInitScript(() => {
    localStorage.setItem('caja-bar:panel', JSON.stringify({ datos: { ok: true, caja: {} }, en: Date.now() }))
    localStorage.setItem('caja-bar:sesion', JSON.stringify({ nombre: 7 }))
  })
  await page.goto('/')
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Registra en la caja' })).toBeVisible() // la sesión dañada no cuenta
})

test('"Mostrar más" del historial vuelve a la primera página al buscar', async ({ page }) => {
  const gastos = Array.from({ length: 60 }, (_, i) => movimientoDePrueba(i + 1, haceDias(1 + (i % 20)), 5, 1 + i, { descripcion: `Gasto ${i + 1}` }))
  await simularSupabase(page, { movimientos: gastos })
  await page.goto('/')
  const historial = page.locator('#historial')
  const filas = historial.locator('p:visible', { hasText: /^Gasto \d+$/ })
  await expect(filas).toHaveCount(40)
  await historial.getByRole('button', { name: /^Mostrar \d+ más$/ }).click()
  await expect(filas).toHaveCount(60)
  await historial.getByRole('searchbox').fill('Compras')
  await historial.getByRole('searchbox').fill('')
  await expect(filas).toHaveCount(40)
})

test('accesibilidad: título de la página, botones "Anular" distinguibles y gráficos sin capa de teclado', async ({ page }) => {
  await simularSupabase(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Caja del Bar' })).toBeVisible()
  await expect(page.locator('#resumen')).toContainText('$241.68')
  await expect(page.locator('.recharts-surface')).not.toHaveCount(0)
  await expect(page.locator('.recharts-surface[tabindex]')).toHaveCount(0) // sin accessibilityLayer dentro de role="img"

  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  const botones = page.locator('#historial').getByRole('button', { name: /^Anular / })
  const nombres = await botones.evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.getAttribute('aria-label')))
  expect(nombres.length).toBeGreaterThan(1)
  expect(new Set(nombres).size).toBe(nombres.length) // cada uno dice cuál movimiento anula
  expect(nombres.some((n) => /Compras \(factura\) de \$45\.00/.test(n ?? ''))).toBe(true)
})

test('al enviar con errores el foco va al primer campo inválido y el error queda unido al campo', async ({ page }) => {
  await simularSupabase(page)
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  const monto = registrar.getByLabel('Monto vendido')
  await expect(monto).toBeFocused()
  await expect(monto).toHaveAttribute('aria-invalid', 'true')
  await expect(monto).toHaveAttribute('aria-describedby', 'monto-mensaje')
  await expect(registrar.locator('#monto-mensaje')).toContainText('Escribe el monto')
})

test('el cliente de Supabase no usa Auth: sin sesión guardada, sin bloqueos de pestañas ni renovaciones', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __locks: number }
    w.__locks = 0
    const locks = navigator.locks
    if (locks) {
      const original = locks.request.bind(locks)
      locks.request = ((...args: unknown[]) => {
        w.__locks += 1
        return (original as (...a: unknown[]) => unknown)(...args)
      }) as typeof locks.request
    }
  })
  const sim = await simularSupabase(page)
  await page.goto('/')
  await expect(page.locator('#resumen')).toContainText('$241.68')
  expect(await page.evaluate(() => (window as unknown as { __locks: number }).__locks)).toBe(0)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sb-')))).toEqual([])
  expect(sim.llamadas.every((l) => !l.fn.startsWith('auth'))).toBe(true)
})

test('sin nada por enviar no se consulta con la clave cada minuto; con pendientes sí se reintenta; al abrir el cajón se refresca la caja', async ({ page }) => {
  const sim = await simularSupabase(page)
  await page.clock.install()
  const registrar = await abrirRegistro(page)
  await expect(registrar.getByText('$241.68').first()).toBeVisible()
  const antes = llamadasA(sim, 'resumen_caja').length

  await page.clock.fastForward(130_000)
  await page.waitForTimeout(500)
  expect(llamadasA(sim, 'resumen_caja')).toHaveLength(antes) // el reloj no dispara consultas con la clave

  // Refresco al abrir: otra persona registró $10 mientras tanto.
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  sim.movimientos.push(movimientoDePrueba(900, hoyEnBar(), 1, 10, { vendedor: 'Anahí' }))
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(registrar.getByText('$251.68').first()).toBeVisible()

  // Con algo por enviar (clave bloqueada un rato) sí se reintenta cada minuto.
  sim.bloqueado = true
  await registrar.getByLabel('Monto vendido').fill('5')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar esta venta?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Por enviar', { exact: true })).toBeVisible()
  const intentos = llamadasA(sim, 'registrar_movimientos').length
  await page.clock.fastForward(65_000)
  await expect.poll(() => llamadasA(sim, 'registrar_movimientos').length).toBeGreaterThan(intentos)
})

test('cierres de caja: con sesión se anula (clave de administración y motivo) y se puede registrar otro ese día; sin sesión no hay "Anular"', async ({ page }) => {
  const sim = await simularSupabase(page, { cierres: [cierreDePrueba(1, hoyEnBar(), 241.68, 241.68)] })
  await page.goto('/')
  const banco = page.locator('#banco')
  await expect(banco).toContainText('Cuadró 1 de 1')
  await expect(banco.getByRole('button', { name: /Anular el cierre/ })).toHaveCount(0) // anular es modificar: pide sesión

  await entrarARegistrar(page)
  const registrar = page.getByRole('dialog', { name: 'Registrar' })
  await registrar.getByRole('button', { name: 'Cierre' }).click()
  await registrar.getByLabel('Efectivo contado').fill('241.68')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar el cierre de caja?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  // Un cierre ACTIVO por día: el servidor lo rechaza y la app explica qué hacer.
  await expect(registrar.getByText(/Ese día ya tiene cierre de caja/).first()).toBeVisible()
  await registrar.getByRole('button', { name: 'Descartar' }).click()
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()

  await banco.getByRole('button', { name: /^Anular el cierre de caja del / }).click()
  const dialogo = page.getByRole('dialog', { name: 'Anular cierre de caja' })
  await dialogo.getByLabel('Motivo').fill('Se contó mal')
  await dialogo.getByLabel('Tu nombre').fill('Efrén')
  await dialogo.getByLabel('Clave de administración').fill('mal')
  await dialogo.getByRole('button', { name: 'Anular cierre' }).click()
  await expect(dialogo.getByText(/Clave incorrecta/)).toBeVisible()
  await dialogo.getByLabel('Clave de administración').fill('admin-123')
  await dialogo.getByRole('button', { name: 'Anular cierre' }).click()
  await expect(page.getByText(/Cierre anulado/)).toBeVisible()
  await expect(banco).toContainText('Anulado por Efrén: Se contó mal')
  await expect(banco).toContainText('Todos los cierres de este periodo están anulados')
  await expect(banco).not.toContainText('Cuadró')
  await expect(banco.getByRole('button', { name: /^Anular el cierre/ })).toHaveCount(0)
  expect(llamadasA(sim, 'anular_cierre').at(-1)?.cuerpo).toMatchObject({ p_cierre_id: 1, p_motivo: 'Se contó mal', p_anulado_por: 'Efrén' })

  // Ahora sí se puede registrar otro cierre ese día.
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await registrar.getByRole('button', { name: 'Cierre' }).click()
  await registrar.getByLabel('Efectivo contado').fill('241.68')
  await registrar.getByRole('button', { name: 'Revisar y guardar' }).click()
  await page.getByRole('dialog', { name: '¿Guardar el cierre de caja?' }).getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(registrar.getByText('Guardado. Ya está en el sistema.')).toBeVisible()
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await expect(banco).toContainText('Cuadró 1 de 1', { timeout: 10_000 }) // el anulado no cuenta, el nuevo sí
})

test('cierres de caja: si la base aún no tiene la actualización, dice qué hacer en vez de "no se pudo conectar"', async ({ page }) => {
  await simularSupabase(page, { cierres: [cierreDePrueba(1, hoyEnBar(), 241.68, 241.68)], sinAnularCierre: true })
  const registrar = await abrirRegistro(page)
  await registrar.getByRole('button', { name: 'Cerrar registrar' }).click()
  await page.locator('#banco').getByRole('button', { name: /^Anular el cierre de caja del / }).click()
  const dialogo = page.getByRole('dialog', { name: 'Anular cierre de caja' })
  await dialogo.getByLabel('Motivo').fill('Se contó mal')
  await dialogo.getByLabel('Tu nombre').fill('Efrén')
  await dialogo.getByLabel('Clave de administración').fill('admin-123')
  await dialogo.getByRole('button', { name: 'Anular cierre' }).click()
  await expect(dialogo.getByText('Falta aplicar la actualización de la base de datos; avisa a quien administra.')).toBeVisible()
})
