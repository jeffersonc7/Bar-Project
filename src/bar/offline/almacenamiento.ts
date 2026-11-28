// Pide al navegador que no borre los datos de la app por falta de espacio: lo que está en la cola sin
// enviar solo existe en este equipo. Nunca debe romper nada (no todos los navegadores lo ofrecen).
let pedido = false

export async function pedirAlmacenamientoPersistente(): Promise<boolean> {
  try {
    if (pedido || typeof navigator === 'undefined' || typeof navigator.storage?.persist !== 'function') return false
    pedido = true
    if (typeof navigator.storage.persisted === 'function' && (await navigator.storage.persisted())) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Solo para las pruebas. */
export function reiniciarPedidoPersistente(): void {
  pedido = false
}
