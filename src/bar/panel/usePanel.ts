import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LLAVES, guardar, leerGuardado } from '../lib/almacen'
import { useEnLinea } from '../lib/hooks'
import { esPanel, obtenerPanel, type Panel } from '../lib/rpc'

const CADA_30_SEGUNDOS = 30_000

interface PanelGuardado {
  datos: Panel
  en: number
}

/** La copia guardada solo sirve si tiene la forma actual; si no, se ignora (y se reemplaza en la próxima carga). */
export function leerCopiaPanel(): PanelGuardado | undefined {
  const copia = leerGuardado<Partial<PanelGuardado>>(LLAVES.panel)
  return copia && esPanel(copia.datos) && typeof copia.en === 'number' ? (copia as PanelGuardado) : undefined
}

export async function cargarPanel(): Promise<Panel> {
  const datos = await obtenerPanel()
  guardar(LLAVES.panel, { datos, en: Date.now() } satisfies PanelGuardado)
  return datos
}

/**
 * Datos del dashboard (públicos, sin clave). Se actualizan cada 30 s con internet;
 * sin internet se muestra la última copia guardada en el equipo.
 */
export function usePanel() {
  const enLinea = useEnLinea()
  // Se lee (y valida) una sola vez: antes se hacía JSON.parse de todo el panel en cada render.
  const [copia] = useState(leerCopiaPanel)

  return useQuery({
    queryKey: ['panel'],
    queryFn: cargarPanel,
    initialData: copia?.datos,
    initialDataUpdatedAt: copia?.en,
    staleTime: 10_000,
    refetchInterval: enLinea ? CADA_30_SEGUNDOS : false,
    // supabase-js ya reintenta las lecturas; con la Data API apagada no se insiste (hay que mostrar qué hacer).
    retry: (intentos, error) => intentos < 1 && !/schema cache|PGRST002/i.test(error.message),
  })
}
