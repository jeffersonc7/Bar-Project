import { afterEach, describe, expect, it, vi } from 'vitest'
import { nuevoId } from '../src/bar/lib/ids'
import { claveRechazada, esProblemaDeClave, explicarErrorServidor, mensajeDeClave } from '../src/bar/lib/rpc'

describe('rpc: clave y errores del servidor', () => {
  it('esProblemaDeClave reconoce los tres códigos de clave', () => {
    for (const c of ['clave_invalida', 'clave_no_configurada', 'bloqueado']) expect(esProblemaDeClave(c)).toBe(true)
    for (const c of ['nota_requerida', 'monto_invalido', '', 'CLAVE_INVALIDA']) expect(esProblemaDeClave(c)).toBe(false)
  })

  it('solo "clave_invalida" cuenta como clave rechazada (cierra sesión)', () => {
    expect(claveRechazada('clave_invalida')).toBe(true)
    expect(claveRechazada('bloqueado')).toBe(false)
    expect(claveRechazada('clave_no_configurada')).toBe(false)
  })

  it('mensajeDeClave dice qué hacer en cada caso', () => {
    const m = (codigo: string, mensaje = 'del servidor') => mensajeDeClave({ ok: false, codigo, mensaje })
    expect(m('clave_invalida')).toMatch(/Clave incorrecta.*5 intentos/)
    expect(m('bloqueado')).toMatch(/bloqueada/)
    expect(m('clave_no_configurada')).toMatch(/administrador/)
    expect(m('otra_cosa', 'texto propio')).toBe('texto propio')
  })

  it('explicarErrorServidor traduce lo técnico', () => {
    expect(explicarErrorServidor('Could not query the database for the schema cache')).toMatch(/Data API/)
    expect(explicarErrorServidor('PGRST002 algo')).toMatch(/Data API/)
    for (const t of ['TypeError: Failed to fetch', 'NetworkError when attempting', 'Load failed', 'Tiempo de espera agotado: el servidor no respondió.', 'AbortError: signal is aborted']) {
      expect(explicarErrorServidor(t)).toMatch(/No se pudo conectar/)
    }
    expect(explicarErrorServidor('duplicate key')).toBe('El servidor respondió con un error: duplicate key')
  })
})

describe('ids', () => {
  afterEach(() => vi.unstubAllGlobals())
  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it('nuevoId da UUID v4 y no se repite', () => {
    const ids = new Set(Array.from({ length: 200 }, nuevoId))
    expect(ids.size).toBe(200)
    for (const id of ids) expect(id).toMatch(V4)
  })

  it('sin crypto.randomUUID (http en la red local) usa getRandomValues y sigue siendo v4', () => {
    const real = globalThis.crypto
    vi.stubGlobal('crypto', { getRandomValues: (b: Uint8Array) => real.getRandomValues(b) })
    const id = nuevoId()
    expect(id).toMatch(V4)
    expect(nuevoId()).not.toBe(id)
  })
})
