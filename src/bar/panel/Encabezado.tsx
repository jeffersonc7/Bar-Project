import { Beer, WifiOff } from 'lucide-react'
import { horaCorta } from '../lib/formato'
import type { Filtros } from './filtros'
import { ChipsPeriodo } from './PanelFiltros'
import type { Sesion } from './sesion'

export interface EstadoEnvio {
  enLinea: boolean
  pendientes: number
  sincronizando: boolean
  actualizado: Date | null
  enviar: () => void
}

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

/**
 * Cabecera: marca, estado de la conexión y quién está registrando. En escritorio lleva a la derecha el
 * periodo (control segmentado); en el celular el periodo va debajo, dentro de la página. Las acciones
 * (Registrar, Filtros, tema, salir) viven en el dock.
 */
export function Encabezado({
  sesion,
  estado,
  filtros,
  alCambiarFiltros,
}: {
  sesion: Sesion | null
  estado: EstadoEnvio
  filtros: Filtros
  alCambiarFiltros: (f: Filtros) => void
}) {
  return (
    <header className="flex items-center gap-3 pt-4 lg:pt-6">
      <div className="flex size-11 shrink-0 -rotate-3 items-center justify-center rounded-xl bg-acento text-on-acento" aria-hidden="true">
        <Beer className="size-6" />
      </div>
      <div className="min-w-0">
        <p className="font-display text-[2rem] leading-none font-bold">Caja del Bar</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted" role="status">
          {!estado.enLinea ? (
            <>
              <WifiOff className="size-3.5" aria-hidden="true" /> Sin internet
            </>
          ) : estado.actualizado ? (
            <>Actualizado {horaCorta(estado.actualizado)}</>
          ) : (
            'Conectando…'
          )}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-3">
        {sesion && (
          <span className="flex items-center gap-2" title={`Registrando como ${sesion.nombre}`}>
            <span className="flex size-9 items-center justify-center rounded-full bg-acento-suave text-xs font-bold text-acento-texto" aria-hidden="true">
              {iniciales(sesion.nombre)}
            </span>
            <span className="hidden text-sm font-semibold sm:inline">{sesion.nombre}</span>
          </span>
        )}
        <div className="max-lg:hidden">
          <ChipsPeriodo filtros={filtros} alCambiar={alCambiarFiltros} />
        </div>
      </div>
    </header>
  )
}
