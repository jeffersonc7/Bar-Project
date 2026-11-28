import { ReceiptText, WifiOff } from 'lucide-react'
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
 * periodo (fila de teclas); en el celular el periodo va debajo, dentro de la página. Las acciones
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
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accion text-on-accion shadow-[inset_0_-3px_0_rgba(0,0,0,0.25)]" aria-hidden="true">
        <ReceiptText className="size-6" />
      </div>
      <div className="min-w-0">
        <p className="font-mono text-lg leading-none font-bold tracking-[0.14em] uppercase">Caja del Bar</p>
        <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-muted" role="status">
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
            <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-sheet font-mono text-xs font-bold text-ink" aria-hidden="true">
              {iniciales(sesion.nombre)}
            </span>
            <span className="hidden text-sm font-bold sm:inline">{sesion.nombre}</span>
          </span>
        )}
        <div className="max-lg:hidden">
          <ChipsPeriodo filtros={filtros} alCambiar={alCambiarFiltros} />
        </div>
      </div>
    </header>
  )
}
