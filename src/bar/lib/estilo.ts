import { useSyncExternalStore } from 'react'
import { ESTILO_INICIAL, estiloPorId, type Estilo, type IdEstilo } from '../estilos/catalogo'

const CLAVE = 'bar-estilo'

let actual: Estilo = estiloPorId(ESTILO_INICIAL)
const oyentes = new Set<() => void>()

function aplicar(e: Estilo) {
  actual = e
  document.documentElement.dataset.estilo = e.id
  oyentes.forEach((avisar) => avisar())
}

/** public/tema-inicial.js ya puso data-estilo antes de pintar; aquí solo se sincroniza el estado. */
export function iniciarEstilo() {
  let guardado: string | null = null
  try {
    guardado = localStorage.getItem(CLAVE)
  } catch {
    /* almacenamiento bloqueado: estilo inicial */
  }
  aplicar(estiloPorId(guardado ?? document.documentElement.dataset.estilo))
}

export function cambiarEstilo(id: IdEstilo) {
  try {
    localStorage.setItem(CLAVE, id)
  } catch {
    /* no se recuerda, pero se ve */
  }
  aplicar(estiloPorId(id))
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar)
  return () => {
    oyentes.delete(avisar)
  }
}

export function useEstilo(): [Estilo, (id: IdEstilo) => void] {
  const estilo = useSyncExternalStore(suscribir, () => actual, () => actual)
  return [estilo, cambiarEstilo]
}
