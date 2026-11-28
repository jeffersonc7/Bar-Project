// Límites de tiempo para la red: sin ellos, un wifi "conectado sin salida" deja la petición colgada
// para siempre y el cajón de registro queda bloqueado.
import { TIEMPO_MAXIMO_RED_MS } from './config'

type Fetch = typeof fetch

/**
 * Envuelve fetch para cortar la petición a los `ms` milisegundos. Respeta la señal que ya traiga la petición.
 * (AbortController en vez de AbortSignal.timeout/any: funciona también en navegadores más viejos.)
 * El tiempo corre hasta recibir la respuesta; leer el cuerpo ya no se limita.
 */
export function crearFetchConTiempo(base: Fetch, ms: number = TIEMPO_MAXIMO_RED_MS): Fetch {
  return async (entrada, init) => {
    const control = new AbortController()
    let agotado = false
    const temporizador = setTimeout(() => {
      agotado = true
      control.abort()
    }, ms)
    const señalOriginal = init?.signal
    const alAbortarOriginal = () => control.abort()
    if (señalOriginal) {
      if (señalOriginal.aborted) control.abort()
      else señalOriginal.addEventListener('abort', alAbortarOriginal, { once: true })
    }
    try {
      return await base(entrada, { ...init, signal: control.signal })
    } catch (error) {
      // Mensaje claro (explicarErrorServidor lo reconoce) en vez de "signal is aborted without reason".
      if (agotado) throw new Error('Tiempo de espera agotado: el servidor no respondió.')
      throw error
    } finally {
      clearTimeout(temporizador)
      señalOriginal?.removeEventListener('abort', alAbortarOriginal)
    }
  }
}

/** Espera la promesa, pero no más de `ms`: pasado el tiempo devuelve `alAgotarse` (la promesa sigue su curso). */
export async function conLimite<T, V>(promesa: Promise<T>, ms: number, alAgotarse: V): Promise<T | V> {
  let temporizador: ReturnType<typeof setTimeout> | undefined
  const limite = new Promise<V>((resolver) => {
    temporizador = setTimeout(() => resolver(alAgotarse), ms)
  })
  try {
    return await Promise.race([promesa, limite])
  } finally {
    clearTimeout(temporizador)
  }
}
