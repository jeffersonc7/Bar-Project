import { useMemo, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { dinero, fechaConAnio, fechaCorta, hoyEnBar } from '../lib/formato'
import type { TipoCategoria } from '../lib/rpc'
import { TODOS_LOS_TIPOS, type Filtros } from '../panel/filtros'
import { Boton, Sello, claseEntrada } from '../ui'
import type { Movimiento } from './calculos'

const POR_PAGINA = 40

function coincide(m: Movimiento, texto: string): boolean {
  if (!texto) return true
  const t = texto.toLocaleLowerCase('es')
  return [m.categoria, m.descripcion, m.vendedor, m.registrado_por, m.nota_revision, String(m.monto)]
    .filter(Boolean)
    .some((campo) => String(campo).toLocaleLowerCase('es').includes(t))
}

/**
 * La descripción sin repetir la categoría: el cuaderno anotaba "Venta bar" o "Venta bar sábado" como
 * descripción de una Venta bar. null si no queda nada útil.
 */
export function descripcionUtil(m: { descripcion: string | null; categoria: string }): string | null {
  const d = m.descripcion?.trim()
  if (!d) return null
  const despues = d.slice(m.categoria.length)
  // Solo si la categoría es una palabra completa al inicio ("Entregado a Juan" no empieza con "Entrega").
  if (!d.toLocaleLowerCase('es').startsWith(m.categoria.toLocaleLowerCase('es')) || !/^(?:$|[\s,.:;–-])/.test(despues)) return d
  const resto = despues.replace(/^[\s,.:;–-]+/, '')
  return resto ? resto.charAt(0).toLocaleUpperCase('es') + resto.slice(1) : null
}

const detalleDe = (m: Movimiento) => [m.vendedor && `Vendió ${m.vendedor}`, descripcionUtil(m)].filter(Boolean).join('. ')

const quienDe = (m: Movimiento) => (m.fuente === 'cuaderno' ? 'Anotado en el cuaderno' : `Lo registró ${m.registrado_por}`)

/** Fecha en el margen de la hoja: día grande y mes (el año solo si no es el actual). */
function MargenFecha({ fecha }: { fecha: string }) {
  const [dia, mes] = fechaCorta(fecha).split(' ')
  const anio = fecha.slice(0, 4)
  return (
    <span className="pt-0.5 text-center font-mono text-[11px] leading-tight text-muted uppercase">
      <span className="block text-base font-bold text-ink-2">{dia}</span>
      {mes}
      {anio !== hoyEnBar().slice(0, 4) && <span className="block">{anio}</span>}
    </span>
  )
}

function Monto({ m }: { m: Movimiento }) {
  const salida = m.tipo !== 'ingreso'
  return (
    <span className={`cifras font-bold whitespace-nowrap ${m.anulado ? 'text-muted line-through' : salida ? 'text-salida' : 'text-ingreso'}`}>
      {salida ? '−' : '+'}
      {dinero(m.monto)}
    </span>
  )
}

function Estado({ m }: { m: Movimiento }) {
  return (
    <>
      {m.anulado && (
        <p className="mt-1.5 text-sm text-ink-2">
          <Sello className="mr-1.5 align-[1px]">Anulado</Sello>
          {m.anulado_por && ` por ${m.anulado_por}`}
          {m.motivo_anulacion && `: ${m.motivo_anulacion}`}
        </p>
      )}
      {m.revisar && (
        <p className="mt-1.5 text-sm text-ink-2">
          <Sello tono="alerta" className="mr-1.5 align-[1px]">
            Por revisar
          </Sello>
          {m.nota_revision}
        </p>
      )}
    </>
  )
}

const ATAJOS_TIPO: { texto: string; tipos: TipoCategoria[] }[] = [
  { texto: 'Todos', tipos: TODOS_LOS_TIPOS },
  { texto: 'Ingresos', tipos: ['ingreso'] },
  { texto: 'Gastos', tipos: ['gasto'] },
  { texto: 'Banco', tipos: ['transferencia'] },
]

const mismosTipos = (a: TipoCategoria[], b: TipoCategoria[]) => a.length === b.length && a.every((t) => b.includes(t))

function Atajo({ activo, alTocar, children }: { activo: boolean; alTocar: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={alTocar}
      className={`inline-flex min-h-10 shrink-0 items-center rounded-lg px-3.5 text-sm font-bold whitespace-nowrap transition-colors ${
        activo ? 'bg-accion text-on-accion shadow-[inset_0_2px_0_rgba(0,0,0,0.25)]' : 'border border-line bg-sheet text-ink hover:bg-suave-2'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Registros (ya filtrados por los filtros del panel), con búsqueda. Las píldoras de arriba cambian los
 * mismos filtros del panel (no tienen estado propio). Lista tipo cuaderno en el celular, tabla en pantallas grandes.
 */
export function Historial({
  movimientos,
  filtros,
  alCambiarFiltros,
  porRevisar,
  anulados,
  puedeAnular,
  alAnular,
}: {
  movimientos: Movimiento[]
  filtros: Filtros
  alCambiarFiltros: (f: Filtros) => void
  /** Registros por revisar y anulados en el periodo (para las píldoras). */
  porRevisar: number
  anulados: number
  puedeAnular: boolean
  alAnular: (m: Movimiento) => void
}) {
  const [texto, setTexto] = useState('')
  const [limite, setLimite] = useState(POR_PAGINA)

  const filtrados = useMemo(
    () => movimientos.filter((m) => coincide(m, texto.trim())).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id),
    [movimientos, texto],
  )
  const visibles = filtrados.slice(0, limite)
  const cambiar = (parcial: Partial<Filtros>) => alCambiarFiltros({ ...filtros, ...parcial })

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative block min-w-0 flex-1 basis-64">
          <span className="sr-only">Buscar en el historial</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar categoría, detalle, persona o monto"
            className={`${claseEntrada} !py-2.5 pl-11 text-sm`}
          />
        </label>
        <p className="font-mono text-sm text-muted" role="status">
          {filtrados.length === 1 ? '1 registro' : `${filtrados.length} registros`}
        </p>
      </div>

      {/* Bajan de línea en vez de salirse de la pantalla: en el celular se veían cortados. */}
      <div role="group" aria-label="Mostrar" className="mt-3 flex flex-wrap items-center gap-1.5">
        {ATAJOS_TIPO.map((a) => (
          <Atajo key={a.texto} activo={mismosTipos(filtros.tipos, a.tipos)} alTocar={() => cambiar({ tipos: [...a.tipos], categorias: [] })}>
            {a.texto}
          </Atajo>
        ))}
        <span className="mx-1 h-5 w-px shrink-0 bg-line max-sm:hidden" aria-hidden="true" />
        <Atajo activo={filtros.soloRevisar} alTocar={() => cambiar({ soloRevisar: !filtros.soloRevisar })}>
          Por revisar{porRevisar ? ` (${porRevisar})` : ''}
        </Atajo>
        <Atajo activo={filtros.verAnulados} alTocar={() => cambiar({ verAnulados: !filtros.verAnulados })}>
          Ver anulados{anulados ? ` (${anulados})` : ''}
        </Atajo>
      </div>

      {/* Celular: hoja de cuaderno, la fecha en el margen */}
      <ol className="ticket mt-4 px-1 pt-3 pb-4 sm:hidden">
        {visibles.map((m) => (
          <li key={m.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] gap-x-2.5 border-b border-dashed border-line py-3 pr-3 last:border-b-0">
            <MargenFecha fecha={m.fecha} />
            <div className="min-w-0">
              <p className={`font-bold ${m.anulado ? 'text-muted line-through' : ''}`}>{m.categoria}</p>
              {detalleDe(m) && <p className="text-sm text-ink-2">{detalleDe(m)}</p>}
              <p className="mt-0.5 text-xs text-muted">{quienDe(m)}</p>
              <Estado m={m} />
              {puedeAnular && !m.anulado && (
                <Boton variante="texto" className="mt-1 text-sm" onClick={() => alAnular(m)}>
                  Anular
                </Boton>
              )}
            </div>
            <span className="pt-0.5">
              <Monto m={m} />
            </span>
          </li>
        ))}
        {filtrados.length === 0 && <li className="px-4 py-10 text-center text-ink-2">No hay registros con estos filtros.</li>}
      </ol>

      {/* Pantallas grandes: tabla (relative contiene el texto sr-only para que no ensanche la página) */}
      <div className="ticket relative mt-4 hidden overflow-x-auto px-1 pt-2 pb-3 sm:block">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr className="border-b-2 border-dashed border-margen text-left text-ink-2">
              <th scope="col" className="px-4 py-3 font-mono text-xs font-bold tracking-wide uppercase">Fecha</th>
              <th scope="col" className="px-4 py-3 font-mono text-xs font-bold tracking-wide uppercase">Categoría y detalle</th>
              <th scope="col" className="px-4 py-3 font-mono text-xs font-bold tracking-wide uppercase">Registró</th>
              <th scope="col" className="px-4 py-3 text-right font-mono text-xs font-bold tracking-wide uppercase">Monto</th>
              {puedeAnular && (
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {visibles.map((m) => (
              <tr key={m.id} className="border-b border-dashed border-line align-top last:border-b-0">
                <td className="cifras px-4 py-3 whitespace-nowrap text-ink-2">{fechaConAnio(m.fecha)}</td>
                <td className="px-4 py-3">
                  <p className={`font-bold ${m.anulado ? 'text-muted line-through' : ''}`}>{m.categoria}</p>
                  {detalleDe(m) && <p className="text-ink-2">{detalleDe(m)}</p>}
                  <Estado m={m} />
                </td>
                <td className="px-4 py-3 text-ink-2">{m.fuente === 'cuaderno' ? 'Cuaderno' : m.registrado_por}</td>
                <td className="px-4 py-3 text-right">
                  <Monto m={m} />
                </td>
                {puedeAnular && (
                  <td className="px-4 py-3 text-right">
                    {!m.anulado && (
                      <Boton variante="texto" className="text-sm" onClick={() => alAnular(m)}>
                        Anular
                      </Boton>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-2">
                  No hay registros con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtrados.length > limite && (
        <Boton variante="secundario" className="mt-4 w-full sm:w-auto" onClick={() => setLimite((l) => l + POR_PAGINA)}>
          Mostrar {Math.min(POR_PAGINA, filtrados.length - limite)} más
        </Boton>
      )}
    </div>
  )
}
