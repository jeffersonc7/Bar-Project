// Sesión de quien registra: nombre + clave del bar. "Recordarme" la guarda en el celular
// (localStorage); si no, dura hasta cerrar la pestaña (sessionStorage).
import { LLAVES, borrarGuardado, guardar, leerGuardado } from '../lib/almacen'
import type { Sesion } from '../registrar/tipos'

export type { Sesion }

/** Lo guardado puede estar viejo o dañado: solo vale con nombre y clave en texto. */
export function esSesion(x: unknown): x is Sesion {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return typeof s.nombre === 'string' && s.nombre.trim() !== '' && typeof s.clave === 'string' && s.clave !== ''
}

function leerTemporal(): unknown {
  try {
    const texto = sessionStorage.getItem(LLAVES.sesion)
    return texto ? JSON.parse(texto) : null
  } catch {
    return null
  }
}

export function leerSesion(): Sesion | null {
  const guardada = leerGuardado<unknown>(LLAVES.sesion)
  if (esSesion(guardada)) return guardada
  const temporal = leerTemporal()
  return esSesion(temporal) ? temporal : null
}

export function guardarSesion(sesion: Sesion, recordar: boolean): void {
  borrarSesion()
  if (recordar) {
    guardar(LLAVES.sesion, sesion)
    return
  }
  try {
    sessionStorage.setItem(LLAVES.sesion, JSON.stringify(sesion))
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
