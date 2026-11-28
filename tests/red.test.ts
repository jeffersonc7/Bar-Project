import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearFetchConTiempo, conLimite } from '../src/bar/lib/tiempo'
import { pedirAlmacenamientoPersistente, reiniciarPedidoPersistente } from '../src/bar/offline/almacenamiento'
import { esPanel, explicarErrorServidor } from '../src/bar/lib/rpc'
import { esSesion } from '../src/bar/panel/sesion'
import { escalaConMinimo } from '../src/bar/dashboard/graficos'

describe('fetch con tiempo máximo (wifi conectado sin salida)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  /** Un fetch que no responde nunca, salvo que lo aborten. */
  const colgado = ((_: unknown, init?: RequestInit) =>
    new Promise((_resolver, rechazar) => {
      init?.signal?.addEventListener('abort', () => rechazar(new DOMException('aborted', 'AbortError')))
    })) as unknown as typeof fetch

  it('corta la petición pasado el tiempo, con un mensaje que la app sabe explicar', async () => {
    const f = crearFetchConTiempo(colgado, 15_000)
    const resultado = f('https://x.test').catch((e: Error) => e)
    await vi.advanceTimersByTimeAsync(15_000)
    const error = await resultado
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toMatch(/tiempo de espera/i)
    expect(explicarErrorServidor((error as Error).message)).toMatch(/No se pudo conectar/)
  })

  it('si responde a tiempo, devuelve la respuesta y no deja temporizadores', async () => {
    const respuesta = new Response('{}')
    const f = crearFetchConTiempo((async () => respuesta) as unknown as typeof fetch, 15_000)
    await expect(f('https://x.test')).resolves.toBe(respuesta)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('respeta la señal que ya traía la petición', async () => {
    const f = crearFetchConTiempo(colgado, 15_000)
    const control = new AbortController()
    const resultado = f('https://x.test', { signal: control.signal }).catch((e: Error) => e)
    control.abort()
    const error = await resultado
    expect((error as Error).name).toBe('AbortError')
  })

  it('conLimite devuelve el valor de reserva si la promesa se cuelga', async () => {
    const colgada = new Promise<string>(() => {})
    const r = conLimite(colgada, 20_000, 'tarde')
    await vi.advanceTimersByTimeAsync(20_000)
    await expect(r).resolves.toBe('tarde')
    await expect(conLimite(Promise.resolve('ok'), 20_000, 'tarde')).resolves.toBe('ok')
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('almacenamiento persistente', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    reiniciarPedidoPersistente()
  })

  it('lo pide una vez y no rompe si el navegador no lo ofrece', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persist, persisted: async () => false } })
    expect(await pedirAlmacenamientoPersistente()).toBe(true)
    expect(await pedirAlmacenamientoPersistente()).toBe(false) // ya se pidió en esta sesión
    expect(persist).toHaveBeenCalledTimes(1)

    reiniciarPedidoPersistente()
    vi.stubGlobal('navigator', {})
    expect(await pedirAlmacenamientoPersistente()).toBe(false)

    reiniciarPedidoPersistente()
    vi.stubGlobal('navigator', { storage: { persist: async () => Promise.reject(new Error('no')) } })
    expect(await pedirAlmacenamientoPersistente()).toBe(false)
  })
})

describe('datos guardados con otra forma no deben tumbar la app', () => {
  const panel = { ok: true, hoy: '2026-10-27', caja: { efectivo_en_caja: 1, fondo_caja: 150, para_transferir: 0 }, categorias: [], movimientos: [], cierres: [] }

  it('esPanel pide la forma que usa la pantalla', () => {
    expect(esPanel(panel)).toBe(true)
    expect(esPanel(null)).toBe(false)
    expect(esPanel({})).toBe(false)
    expect(esPanel({ ...panel, movimientos: undefined })).toBe(false)
    expect(esPanel({ ...panel, cierres: 'x' })).toBe(false)
    expect(esPanel({ ...panel, caja: null })).toBe(false)
  })

  it('esSesion pide nombre y clave en texto', () => {
    expect(esSesion({ nombre: 'Viviana', clave: '1234' })).toBe(true)
    expect(esSesion({ nombre: 'Viviana' })).toBe(false)
    expect(esSesion({ nombre: '', clave: '1234' })).toBe(false)
    expect(esSesion({ nombre: 'Ana', clave: 1234 })).toBe(false)
    expect(esSesion('texto')).toBe(false)
    expect(esSesion(null)).toBe(false)
  })
})

describe('escala del gráfico de saldo', () => {
  it('sin negativos empieza en 0', () => {
    const e = escalaConMinimo(0, 241.68)
    expect(e.inicio).toBe(0)
    expect(e.marcas[0]).toBe(0)
    expect(e.marcas.at(-1)).toBe(e.tope)
  })

  it('con saldo negativo el eje baja hasta incluirlo', () => {
    const e = escalaConMinimo(-30, 100)
    expect(e.inicio).toBeLessThanOrEqual(-30)
    expect(e.tope).toBeGreaterThanOrEqual(100)
    expect(e.marcas).toContain(0)
    expect(e.marcas[0]).toBe(e.inicio)
  })

  it('todo negativo', () => {
    const e = escalaConMinimo(-80, 0)
    expect(e.inicio).toBeLessThanOrEqual(-80)
    expect(e.tope).toBe(0)
  })
})
