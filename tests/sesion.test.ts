import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DIAS_DE_SESION, borrarSesion, guardarSesion, leerSesion } from '../src/bar/panel/sesion'

/** Almacenamiento mínimo en memoria (las pruebas corren en Node, sin navegador). */
function almacenFalso(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial))
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    datos,
  }
}

const LLAVE = 'caja-bar:sesion'
const AHORA = Date.parse('2026-11-01T12:00:00Z')
const DIA = 24 * 60 * 60 * 1000

describe('sesión con caducidad', () => {
  let local: ReturnType<typeof almacenFalso>
  let temporal: ReturnType<typeof almacenFalso>

  beforeEach(() => {
    local = almacenFalso()
    temporal = almacenFalso()
    vi.stubGlobal('localStorage', local)
    vi.stubGlobal('sessionStorage', temporal)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('una sesión guardada vale hasta que vence (14 días)', () => {
    expect(DIAS_DE_SESION).toBe(14)
    guardarSesion({ nombre: 'Viviana', clave: '1234' }, true, AHORA)
    expect(JSON.parse(local.datos.get(LLAVE) ?? '{}').vence).toBe(AHORA + 14 * DIA)
    expect(leerSesion(AHORA + 13 * DIA)).toEqual({ nombre: 'Viviana', clave: '1234' })
    expect(leerSesion(AHORA + 14 * DIA + 1)).toBeNull()
    expect(local.datos.has(LLAVE)).toBe(false) // la vencida se borra
  })

  it('sin "Recordarme" va a sessionStorage, también con caducidad', () => {
    guardarSesion({ nombre: 'Saidy', clave: '4321' }, false, AHORA)
    expect(local.datos.has(LLAVE)).toBe(false)
    expect(leerSesion(AHORA + DIA)).toEqual({ nombre: 'Saidy', clave: '4321' })
    expect(leerSesion(AHORA + 15 * DIA)).toBeNull()
  })

  it('una sesión sin "vence" (de una versión anterior) no vale y se borra', () => {
    local.datos.set(LLAVE, JSON.stringify({ nombre: 'Viviana', clave: '1234' }))
    expect(leerSesion(AHORA)).toBeNull()
    expect(local.datos.has(LLAVE)).toBe(false)
  })

  it('una sesión corrupta no rompe nada', () => {
    local.datos.set(LLAVE, '{no es json')
    temporal.datos.set(LLAVE, JSON.stringify({ nombre: 7, clave: null, vence: 'x' }))
    expect(leerSesion(AHORA)).toBeNull()
    local.datos.set(LLAVE, JSON.stringify({ nombre: 'A', clave: '1', vence: 'mañana' }))
    expect(leerSesion(AHORA)).toBeNull()
    local.datos.set(LLAVE, JSON.stringify([1, 2]))
    expect(leerSesion(AHORA)).toBeNull()
  })

  it('cerrar sesión borra las dos copias', () => {
    guardarSesion({ nombre: 'Viviana', clave: '1234' }, true, AHORA)
    temporal.datos.set(LLAVE, 'x')
    borrarSesion()
    expect(local.datos.has(LLAVE)).toBe(false)
    expect(temporal.datos.has(LLAVE)).toBe(false)
  })
})
