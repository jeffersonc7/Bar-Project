import { useSyncExternalStore } from 'react'

export type Tema = 'oscuro' | 'claro'

const CLAVE = 'bar-tema'
const COLOR_BARRA: Record<Tema, string> = { oscuro: '#1c2621', claro: '#f7f3e8' }
const CONSULTA_CLARO = '(prefers-color-scheme: light)'

/** El tema que la persona eligió con el botón en este equipo; null si nunca eligió. */
function elegidoGuardado(): Tema | null {
  try {
    const v = localStorage.getItem(CLAVE)
    if (v === 'claro' || v === 'oscuro') return v
  } catch {
    /* modo privado o almacenamiento bloqueado: se sigue la preferencia del teléfono */
  }
  return null
}

/** Lo que tiene configurado el teléfono o el navegador (modo claro u oscuro del sistema). */
function delSistema(): Tema {
  return typeof window !== 'undefined' && window.matchMedia?.(CONSULTA_CLARO).matches ? 'claro' : 'oscuro'
}

let elegido: Tema | null = null
let actual: Tema = 'oscuro'
const oyentes = new Set<() => void>()

function aplicar(t: Tema) {
  actual = t
  document.documentElement.dataset.tema = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR_BARRA[t])
  oyentes.forEach((avisar) => avisar())
}

/**
 * Se llama una vez antes de dibujar la app (public/tema-inicial.js ya puso el atributo antes de pintar).
 * Mientras la persona no elija, el tema sigue al del teléfono también si lo cambia con la app abierta.
 */
export function iniciarTema() {
  elegido = elegidoGuardado()
  aplicar(elegido ?? delSistema())
  window.matchMedia?.(CONSULTA_CLARO).addEventListener?.('change', () => {
    if (!elegido) aplicar(delSistema())
  })
}

/** Elección explícita con el botón: se guarda en este equipo y deja de seguir al teléfono. */
export function cambiarTema(t: Tema) {
  elegido = t
  try {
    localStorage.setItem(CLAVE, t)
  } catch {
    /* la preferencia no se guarda, pero el cambio de esta visita sí se ve */
  }
  aplicar(t)
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar)
  return () => {
    oyentes.delete(avisar)
  }
}

/** Tema actual y la función para alternarlo (oscuro ↔ claro). */
export function useTema(): [Tema, () => void] {
  const tema = useSyncExternalStore(suscribir, () => actual, () => 'oscuro' as Tema)
  return [tema, () => cambiarTema(tema === 'oscuro' ? 'claro' : 'oscuro')]
}
