import { Check, ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react'
import { ESTILOS } from '../estilos/catalogo'
import { useEstilo } from '../lib/estilo'
import { useTema } from '../lib/tema'
import { Boton, Dialogo } from '../ui'

/**
 * Cápsula flotante para comparar las propuestas desde el celular: las flechas cambian de estilo al
 * instante (sin abrir nada) y el nombre abre la lista completa. Va sobre el dock en el celular y
 * abajo a la derecha en escritorio.
 */
export function BarraPropuestas({ alAbrir }: { alAbrir: () => void }) {
  const [estilo, cambiar] = useEstilo()
  const i = ESTILOS.findIndex((e) => e.id === estilo.id)
  const ir = (paso: number) => cambiar(ESTILOS[(i + paso + ESTILOS.length) % ESTILOS.length]!.id)
  return (
    <div className="cristal-fuerte fixed right-3 bottom-[calc(5.6rem+env(safe-area-inset-bottom,0px))] left-3 z-40 mx-auto flex max-w-sm items-center gap-1 rounded-full p-1 lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-80">
      <button type="button" onClick={() => ir(-1)} aria-label="Propuesta anterior" className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-suave-2 hover:text-ink">
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={alAbrir} className="flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 text-sm transition-colors hover:bg-suave-2">
        <span className="rounded-full bg-acento-suave px-2 py-0.5 text-[11px] font-bold text-acento-texto">Demo</span>
        <span className="truncate font-semibold">
          {i + 1}/{ESTILOS.length} · {estilo.nombre}
        </span>
      </button>
      <button type="button" onClick={() => ir(1)} aria-label="Propuesta siguiente" className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-suave-2 hover:text-ink">
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  )
}

/** Lista de las 7 propuestas con su muestra de colores y el modo claro/oscuro. */
export function SelectorEstilos({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const [estilo, cambiar] = useEstilo()
  const [tema, alternar] = useTema()
  return (
    <Dialogo
      abierto={abierto}
      titulo="Propuestas de diseño"
      alCerrar={alCerrar}
      pie={
        <Boton className="w-full" onClick={alCerrar}>
          Ver {estilo.nombre} en modo {tema}
        </Boton>
      }
    >
      <p className="text-sm text-ink-2">7 estilos, cada uno en claro y oscuro. Es una demo con datos de ejemplo: para registrar, usa la clave 1234.</p>
      <div role="radiogroup" aria-label="Modo" className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-line bg-suave p-1">
        {(['claro', 'oscuro'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={tema === m}
            onClick={() => tema !== m && alternar()}
            className={`flex min-h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${tema === m ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'}`}
          >
            {m === 'claro' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
            {m === 'claro' ? 'Claro' : 'Oscuro'}
          </button>
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {ESTILOS.map((e, i) => {
          const activo = e.id === estilo.id
          return (
            <li key={e.id}>
              <button
                type="button"
                aria-pressed={activo}
                onClick={() => cambiar(e.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${activo ? 'border-acento bg-acento-suave' : 'border-line bg-suave hover:bg-suave-2'}`}
              >
                <span className="flex shrink-0 -space-x-2" aria-hidden="true">
                  {e.muestra[tema].map((color) => (
                    <span key={color} className="size-7 rounded-full border-2 border-sheet-solido" style={{ background: color }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="font-semibold">
                      {i + 1}. {e.nombre}
                    </span>
                    <span className="truncate text-xs text-muted">{e.inspiracion}</span>
                  </span>
                  <span className="block text-sm text-ink-2">{e.descripcion}</span>
                </span>
                {activo && <Check className="size-5 shrink-0 text-acento-texto" aria-hidden="true" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Dialogo>
  )
}
