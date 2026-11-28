// Sesión de quien registra: nombre + clave del bar. "Recordarme" la guarda en el celular
// (localStorage); si no, dura hasta cerrar la pestaña (sessionStorage).
import { LLAVES, borrarGuardado, guardar, leerGuardado } from '../lib/almacen'
import type { Sesion } from '../registrar/tipos'

export type { Sesion }

/** La sesión guardada caduca: una clave que se queda para siempre en un celular perdido es un riesgo. */
export const DIAS_DE_SESION = 14
const DURACION_MS = DIAS_DE_SESION * 24 * 60 * 60 * 1000

/** Lo guardado puede estar viejo o dañado: solo vale con nombre y clave en texto. */
export function esSesion(x: unknown): x is Sesion {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return typeof s.nombre === 'string' && s.nombre.trim() !== '' && typeof s.clave === 'string' && s.clave !== ''
}

/** La sesión guardada, si tiene la forma correcta y no ha vencido (sin `vence` o vencida = no vale). */
function vigente(x: unknown, ahora: number): Sesion | null {
  if (!esSesion(x)) return null
  const vence = (x as { vence?: unknown }).vence
  if (typeof vence !== 'number' || !Number.isFinite(vence) || vence <= ahora) return null
  return { nombre: x.nombre, clave: x.clave }
}

function leerTemporal(): unknown {
  try {
    const texto = sessionStorage.getItem(LLAVES.sesion)
    return texto ? JSON.parse(texto) : null
  } catch {
    return null
  }
}

export function leerSesion(ahora: number = Date.now()): Sesion | null {
  const sesion = vigente(leerGuardado<unknown>(LLAVES.sesion), ahora) ?? vigente(leerTemporal(), ahora)
  // Una sesión vencida o dañada se borra: así la clave no se queda guardada sin servir para nada.
  if (!sesion) borrarSesion()
  return sesion
}

export function guardarSesion(sesion: Sesion, recordar: boolean, ahora: number = Date.now()): void {
  borrarSesion()
  const guardada = { nombre: sesion.nombre, clave: sesion.clave, vence: ahora + DURACION_MS }
  if (recordar) {
    guardar(LLAVES.sesion, guardada)
    return
  }
  try {
    sessionStorage.setItem(LLAVES.sesion, JSON.stringify(guardada))
  } catch {
    // Sin almacenamiento: la sesión vive solo en memoria.
  }
}

export function borrarSesion(): void {
  borrarGuardado(LLAVES.sesion)
  try {
    sessionStorage.removeItem(LLAVES.sesion)
  } catch {
    // Ignorado a propósito.
  }
}
