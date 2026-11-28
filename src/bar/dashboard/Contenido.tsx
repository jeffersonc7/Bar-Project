import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, CalendarDays, ChartNoAxesColumn, Coins, Landmark, Scale, TrendingUp, type LucideIcon } from 'lucide-react'
import { useEstilo } from '../lib/estilo'
import { useMenosMovimiento } from '../lib/hooks'
import { dinero, dineroConSigno, fechaConAnio, fechaLarga, mesLargo } from '../lib/formato'
import type { Panel } from '../lib/rpc'
import { aplicarFiltros, rangoAnterior, rangoDeFiltros, textoRango, variacion, type Filtros } from '../panel/filtros'
import { Aviso, Boton, IconoAlerta, IconoOk, Pildora, Tarjeta } from '../ui'
import { AnularDialogo } from './AnularDialogo'
import {
  flujoPorMes,
  gastosMasGrandes,
  gastosPorCategoria,
  gastosPorMes,
  mesesDelRango,
  resumenVentas,
  saldoEnRango,
  SIN_VENDEDOR,
  totales,
  ultimaFecha,
  ventasPorSemana,
  ventasPorVendedor,
  type Cierre,
  type Movimiento,
} from './calculos'
import { colorDeCategoria, type ColoresGrafico } from './colores'
import { BarraReparto, BarrasHorizontales, GraficoFlujo, GraficoGastosPorMes, GraficoSaldo, GraficoVentasSemana, Leyenda, MarcoGrafico, TablaDatos } from './graficos'
import { Historial } from './Historial'
import { Cifra, Dona, Medidor, Sparkline } from './piezas'

function Seccion({
  id,
  titulo,
  descripcion,
  antes,
  derecha,
  principal = false,
  children,
}: {
  id: string
  titulo: string
  descripcion?: ReactNode
  /** Línea pequeña sobre el título (p. ej. el periodo). */
  antes?: ReactNode
  /** Lo que va a la derecha del título en pantallas grandes (los indicadores del resumen). */
  derecha?: ReactNode
  /** La primera sección lleva el título grande de la página, en dos líneas. */
  principal?: boolean
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-24">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {antes && <p className="text-sm text-muted">{antes}</p>}
          <h2
            id={`${id}-titulo`}
            className={`titulo ${principal ? 'mt-1 max-w-[5.5em] text-[3.1rem] leading-[1.02] text-balance sm:text-6xl' : 'text-[1.9rem] leading-tight sm:text-4xl'}`}
          >
            {titulo}
          </h2>
          {descripcion && <p className="mt-2 max-w-2xl text-sm text-ink-2">{descripcion}</p>}
        </div>
        {derecha}
      </div>
      <div className="mt-6 sm:mt-8">{children}</div>
    </section>
  )
}

type Formato = (n: number) => string
const entero: Formato = (n) => String(Math.round(n))

/** Variación contra el periodo anterior: píldora con flecha y signo (nunca solo color). Sin comparación posible no dice nada. */
function Comparacion({ delta, subirEsBueno, nota, plana = false }: { delta: number | null; subirEsBueno: boolean; nota?: string; plana?: boolean }) {
  if (delta !== null && Number.isFinite(delta)) {
    const sube = delta > 0
    const Flecha = sube ? ArrowUpRight : ArrowDownRight
    const tono = delta === 0 ? 'neutro' : sube === subirEsBueno ? 'ok' : 'salida'
    const texto = `${sube ? '+' : ''}${Math.round(delta * 100)}%`
    if (plana) {
      // Sobre fondos pastel: sin colores de estado (no se leerían), solo flecha y texto.
      return (
        <span className="flex items-center gap-1 text-xs font-semibold opacity-80">
          {delta !== 0 && <Flecha className="size-3.5" aria-hidden="true" />}
          {texto} <span className="font-normal">vs. antes</span>
        </span>
      )
    }
    return (
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <Pildora tono={tono}>
          {delta !== 0 && <Flecha className="size-3" aria-hidden="true" />}
          {texto}
        </Pildora>
        <span className="text-xs text-muted">vs. periodo anterior</span>
      </span>
    )
  }
  return nota ? <span className={`text-xs ${plana ? 'opacity-75' : 'text-muted'}`}>{nota}</span> : null
}

/** Ícono dentro de un círculo teñido con el color del dato (el único color de la interfaz es el de los datos y los acentos). */
function IconoCirculo({ icono: Icono, color, grande = false }: { icono: LucideIcon; color: string; grande?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ${grande ? 'size-12' : 'size-9'}`}
      style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
      aria-hidden="true"
    >
      <Icono className={grande ? 'size-5' : 'size-[18px]'} />
    </span>
  )
}

interface DatosIndicador {
  icono: LucideIcon
  color: string
  etiqueta: string
  numero: number
  formato: Formato
  delta: number | null
  subirEsBueno: boolean
  nota?: string
  /** Valores por mes para el minigráfico (estilos con fichas). */
  serie?: number[]
}

/** Indicador en línea del encabezado: ícono en círculo, cifra, etiqueta y variación. */
function IndicadorLinea({ icono, color, etiqueta, numero, formato, delta, subirEsBueno, nota }: DatosIndicador) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <IconoCirculo icono={icono} color={color} grande />
      <div className="min-w-0">
        <Cifra valor={numero} formato={formato} className="cifras titulo block text-[1.6rem] leading-none" />
        <p className="mt-1 text-sm text-ink-2">{etiqueta}</p>
        <div className="mt-1.5">
          <Comparacion delta={delta} subirEsBueno={subirEsBueno} nota={nota} />
        </div>
      </div>
    </div>
  )
}

/** Ficha (estilos con fichas o pastel): etiqueta e ícono arriba, cifra, variación y minigráfico del periodo. */
function IndicadorFicha({ icono: Icono, color, etiqueta, numero, formato, delta, subirEsBueno, nota, serie, pastel = false, tono = 1 }: DatosIndicador & { pastel?: boolean; tono?: 1 | 2 | 3 | 4 }) {
  return (
    <div
      className={`viva min-w-0 p-4 ${pastel ? 'rounded-[var(--radio)] text-pastel-texto shadow-[var(--sombra)]' : 'cristal'}`}
      style={pastel ? { background: `var(--pastel-${tono})` } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={`min-w-0 text-sm font-semibold ${pastel ? 'opacity-80' : 'text-ink-2'}`}>{etiqueta}</p>
        {pastel ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black/10" aria-hidden="true">
            <Icono className="size-4" />
          </span>
        ) : (
          <IconoCirculo icono={Icono} color={color} />
        )}
      </div>
      <Cifra valor={numero} formato={formato} className="cifras titulo mt-2 block text-[1.55rem] leading-tight" />
      <div className="mt-1">
        <Comparacion delta={delta} subirEsBueno={subirEsBueno} nota={nota} plana={pastel} />
      </div>
      {serie && serie.length > 1 && <Sparkline valores={serie} color={pastel ? 'currentColor' : color} className="mt-2 h-8 w-full" />}
    </div>
  )
}

/** Indicador en tarjeta (sección Ventas). */
function IndicadorTarjeta({ icono, color, etiqueta, numero, formato, delta, subirEsBueno, nota }: DatosIndicador) {
  return (
    <div className="cristal viva min-w-0 p-4">
      <div className="flex items-center gap-2.5">
        <IconoCirculo icono={icono} color={color} />
        <p className="text-sm font-semibold text-ink-2">{etiqueta}</p>
      </div>
      <Cifra valor={numero} formato={formato} className="cifras titulo mt-3 block text-[1.65rem] leading-tight" />
      <div className="mt-1.5">
        <Comparacion delta={delta} subirEsBueno={subirEsBueno} nota={nota} />
      </div>
    </div>
  )
}

interface FilaReparto {
  clave: string | number
  etiqueta: string
  valor: number
  color: string
  detalle?: string
}

/** Gastos por categoría en la forma que usa cada estilo: barra segmentada, dona o barras con riel. */
function RepartoGastos({ variante, filas, total }: { variante: 'barra' | 'dona' | 'barras'; filas: FilaReparto[]; total: number }) {
  if (variante === 'barra') return <BarraReparto filas={filas} />
  if (variante === 'barras') return <BarrasHorizontales filas={filas} />
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
      <Dona
        partes={filas}
        centro={
          <>
            <span className="text-xs text-ink-2">Gastos</span>
            <Cifra valor={total} formato={dinero} className="cifras titulo text-lg" />
          </>
        }
      />
      <ul className="min-w-0 divide-y divide-line">
        {filas.map((f) => (
          <li key={f.clave} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: f.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate" title={f.etiqueta}>
              {f.etiqueta}
            </span>
            <span className="cifras shrink-0 font-semibold">{dinero(f.valor)}</span>
            {f.detalle && <span className="cifras w-10 shrink-0 text-right text-muted">{f.detalle}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ResultadoCierre({ c }: { c: Cierre }) {
  if (c.diferencia === 0) {
    return (
      <Pildora tono="ok">
        <IconoOk className="size-3.5" /> Cuadró
      </Pildora>
    )
  }
  return (
    <Pildora tono="alerta">
      <IconoAlerta className="size-3.5" />
      {c.diferencia > 0 ? 'Sobró' : 'Faltó'} <span className="cifras">{dinero(Math.abs(c.diferencia))}</span>
    </Pildora>
  )
}

interface Consejo {
  texto: ReactNode
  accion?: ReactNode
}

/** Se carga aparte (lazy) desde el panel: los gráficos no pesan en la primera pantalla. */
export default function Contenido({
  panel,
  filtros,
  hoy,
  colores,
  netoPendiente,
  pendientes,
  puedeAnular,
  alVerTodo,
  alAnulado,
  alCambiarFiltros,
  alVerSeccion,
}: {
  panel: Panel
  filtros: Filtros
  hoy: string
  colores: ColoresGrafico
  /** Efecto en caja de lo registrado en este equipo que aún no se envía. */
  netoPendiente: number
  pendientes: number
  /** Solo con sesión (anular es modificar datos). */
  puedeAnular: boolean
  alVerTodo: () => void
  alAnulado: () => void
  /** Para que los atajos del historial y "Ver cuáles" cambien los mismos filtros del panel. */
  alCambiarFiltros: (f: Filtros) => void
  /** Avisa qué sección se está viendo (el menú la marca). Vive aquí porque este contenido carga aparte. */
  alVerSeccion: (id: string) => void
}) {
  const [aAnular, setAAnular] = useState<Movimiento | null>(null)
  const [avisoAnulado, setAvisoAnulado] = useState(false)
  const menosMovimiento = useMenosMovimiento()
  const [estilo] = useEstilo()
  const raiz = useRef<HTMLDivElement>(null)
  const rango = useMemo(() => rangoDeFiltros(filtros, hoy), [filtros, hoy])

  // Qué sección se ve: se observa aquí, cuando las secciones ya existen (este contenido se descarga
  // aparte; observarlas desde el panel las buscaba antes de que se dibujaran y el menú nunca cambiaba).
  useEffect(() => {
    const secciones = raiz.current?.querySelectorAll<HTMLElement>(':scope > section[id]')
    if (!secciones?.length) return
    const observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.find((e) => e.isIntersecting)
        if (visible) alVerSeccion(visible.target.id)
      },
      { rootMargin: '-20% 0px -70% 0px' },
    )
    secciones.forEach((s) => observador.observe(s))
    return () => observador.disconnect()
  }, [alVerSeccion])

  const c = useMemo(() => {
    const todos = panel.movimientos
    const filtrados = aplicarFiltros(todos, filtros, rango)
    const previo = rangoAnterior(rango)
    const anteriores = previo ? aplicarFiltros(todos, filtros, previo) : null
    const meses = mesesDelRango(rango, todos)
    const categoriasGasto = panel.categorias.filter((cat) => cat.tipo === 'gasto')
    return {
      filtrados,
      categoriasGasto,
      t: totales(filtrados),
      // Sin movimientos en el periodo no se compara (evita un "−100%" que solo confunde).
      tPrevio: anteriores && filtrados.length > 0 ? totales(anteriores) : null,
      porCategoria: gastosPorCategoria(filtrados),
      porMes: gastosPorMes(filtrados, meses, categoriasGasto),
      flujo: flujoPorMes(filtrados, meses),
      // El saldo es de toda la caja: no depende de los filtros de tipo o categoría.
      saldo: saldoEnRango(todos, rango),
      semanas: ventasPorSemana(filtrados, rango),
      vendedores: ventasPorVendedor(filtrados),
      ventas: resumenVentas(filtrados),
      grandes: gastosMasGrandes(filtrados),
      transferencias: filtrados.filter((m) => m.tipo === 'transferencia' && !m.anulado).sort((a, b) => b.fecha.localeCompare(a.fecha)),
      cierres: panel.cierres.filter((ci) => (rango.desde === null || ci.fecha >= rango.desde) && ci.fecha <= rango.hasta),
      porRevisar: filtrados.filter((m) => m.revisar && !m.anulado).length,
      // Anulados del periodo, aunque ahora estén ocultos (para decirlo en la píldora "Ver anulados").
      anulados: aplicarFiltros(todos, { ...filtros, verAnulados: true }, rango).filter((m) => m.anulado).length,
      ultima: ultimaFecha(todos.filter((m) => !m.anulado)),
    }
  }, [panel, filtros, rango])

  const efectivo = Math.round((panel.caja.efectivo_en_caja + netoPendiente) * 100) / 100
  const fondo = panel.caja.fondo_caja
  const paraTransferir = Math.max(0, Math.round((efectivo - fondo) * 100) / 100)
  const t = c.t
  const seriesGasto = c.categoriasGasto.map((cat) => ({ llave: `c${cat.id}`, nombre: cat.nombre, color: colorDeCategoria(cat.id, c.categoriasGasto, colores) }))
  const conGastos = new Set(c.porCategoria.map((g) => g.categoria_id))
  const sinDatos = c.filtrados.length === 0
  const descuadrados = c.cierres.filter((ci) => ci.diferencia !== 0).length
  const ultimoSaldo = c.saldo.at(-1)
  const cierresRecientes = [...c.cierres].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8)

  const verCuales = () => {
    alCambiarFiltros({ ...filtros, soloRevisar: true })
    document.getElementById('historial')?.scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth', block: 'start' })
  }

  // Lo que conviene mirar para decidir, a partir de los datos filtrados.
  const consejos: Consejo[] = []
  if (paraTransferir > 0) consejos.push({ texto: <>Conviene transferir <strong>{dinero(paraTransferir)}</strong> al banco: hay más efectivo en caja del que hace falta tener.</> })
  const mayor = c.porCategoria[0]
  if (mayor) consejos.push({ texto: <><strong>{mayor.categoria}</strong> se lleva el {Math.round(mayor.porcentaje * 100)}% de los gastos ({dinero(mayor.total)}).</> })
  if (c.tPrevio && c.tPrevio.resultado !== 0) {
    const dif = Math.round((t.resultado - c.tPrevio.resultado) * 100) / 100
    consejos.push({ texto: <>El resultado {dif >= 0 ? 'mejoró' : 'bajó'} <strong>{dinero(Math.abs(dif))}</strong> frente al periodo anterior.</> })
  }
  if (c.ventas.mejorDia) consejos.push({ texto: <>El mejor día de ventas fue el {fechaLarga(c.ventas.mejorDia.fecha)}, con <strong>{dinero(c.ventas.mejorDia.total)}</strong>.</> })
  if (descuadrados) consejos.push({ texto: <><strong>{descuadrados}</strong> {descuadrados === 1 ? 'cierre no cuadró' : 'cierres no cuadraron'}; las notas están en Banco y cierres.</> })
  if (c.porRevisar) {
    consejos.push({
      texto: <><strong>{c.porRevisar}</strong> {c.porRevisar === 1 ? 'movimiento tiene' : 'movimientos tienen'} datos por revisar.</>,
      accion: (
        <Boton variante="texto" className="text-sm" onClick={verCuales}>
          Ver cuáles
        </Boton>
      ),
    })
  }

  const datosResumen: DatosIndicador[] = [
    { icono: ArrowDownToLine, color: 'var(--ingreso)', etiqueta: 'Entró', numero: t.ingresos, formato: dinero, delta: c.tPrevio ? variacion(t.ingresos, c.tPrevio.ingresos) : null, subirEsBueno: true, serie: c.flujo.map((f) => f.ingresos) },
    { icono: ArrowUpFromLine, color: 'var(--salida)', etiqueta: 'Se gastó', numero: t.gastos, formato: dinero, delta: c.tPrevio ? variacion(t.gastos, c.tPrevio.gastos) : null, subirEsBueno: false, serie: c.flujo.map((f) => f.gastos) },
    {
      icono: Scale,
      color: t.resultado >= 0 ? 'var(--acento-texto)' : 'var(--salida)',
      etiqueta: 'Resultado',
      numero: t.resultado,
      formato: dineroConSigno,
      delta: c.tPrevio ? variacion(t.resultado, Math.abs(c.tPrevio.resultado)) : null,
      subirEsBueno: true,
      serie: c.flujo.map((f) => f.resultado),
    },
    { icono: Landmark, color: 'var(--alerta)', etiqueta: 'Al banco', numero: t.transferencias, formato: dinero, delta: null, subirEsBueno: true, nota: 'En el periodo', serie: c.flujo.map((f) => f.transferencias) },
  ]
  // "linea": a la derecha del título; "fichas" y "pastel": una fila de fichas bajo el título.
  const indicadoresEnLinea = estilo.kpi === 'linea' && (
    <div className="escalonado grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:gap-x-8">
      {datosResumen.map((d) => (
        <IndicadorLinea key={d.etiqueta} {...d} />
      ))}
    </div>
  )
  const fichas = estilo.kpi !== 'linea' && (
    <div className="escalonado grid grid-cols-2 gap-3 lg:grid-cols-4">
      {datosResumen.map((d, i) => (
        <IndicadorFicha key={d.etiqueta} {...d} pastel={estilo.kpi === 'pastel'} tono={((i % 4) + 1) as 1 | 2 | 3 | 4} />
      ))}
    </div>
  )
  const heroeConColor = estilo.heroe !== 'cristal'

  return (
    <div ref={raiz} className="space-y-14 sm:space-y-16">
      <Seccion id="resumen" titulo="Así va la caja" antes={textoRango(rango)} derecha={indicadoresEnLinea ? <div className="max-lg:hidden">{indicadoresEnLinea}</div> : undefined} principal>
        {(avisoAnulado || (sinDatos && c.ultima)) && (
          <div className="mb-6 space-y-3">
            {avisoAnulado && <Aviso tono="ok">Movimiento anulado. Ya no cuenta para la caja ni para los gráficos.</Aviso>}
            {sinDatos && c.ultima && (
              <Aviso
                tono="info"
                accion={
                  <Boton variante="texto" onClick={alVerTodo}>
                    Ver todo el historial
                  </Boton>
                }
              >
                No hay movimientos con estos filtros. El último registro es del {fechaLarga(c.ultima)}.
              </Aviso>
            )}
          </div>
        )}

        <div className="escalonado grid gap-4 lg:grid-cols-12">
          <div className={`${heroeConColor ? 'heroe-degradado' : 'cristal'} viva relative flex flex-col justify-between overflow-hidden p-6 sm:p-7 lg:col-span-5`}>
            <div className="pointer-events-none absolute inset-0" style={{ background: 'var(--heroe-brillo)' }} aria-hidden="true" />
            <div className="relative">
              <p className="text-sm font-semibold text-heroe-texto-2">Efectivo en caja</p>
              <Cifra valor={efectivo} formato={dinero} className="cifras titulo mt-2 block text-[3.4rem] leading-none sm:text-6xl" />
              <p className="mt-3 max-w-xs text-sm text-heroe-texto-2">El efectivo que hay ahora mismo en la caja.</p>
              {pendientes > 0 && <p className={`mt-2 text-sm ${heroeConColor ? 'font-semibold text-heroe-texto' : 'text-alerta'}`}>Incluye {pendientes === 1 ? '1 registro' : `${pendientes} registros`} por enviar.</p>}
            </div>
            {paraTransferir > 0 ? (
              <div className="relative mt-8 rounded-2xl px-4 py-3" style={{ background: 'var(--heroe-chip-fondo)', color: 'var(--heroe-chip-texto)' }}>
                <p className="text-xs font-semibold opacity-80">Recomendado transferir al banco</p>
                <Cifra valor={paraTransferir} formato={dinero} className="cifras titulo block text-2xl" />
              </div>
            ) : (
              <p className="relative mt-8 rounded-2xl bg-black/10 px-4 py-3 text-sm text-heroe-texto-2">Todavía no hace falta transferir al banco.</p>
            )}
          </div>
          <div className="lg:col-span-7">
            <MarcoGrafico
              titulo="Efectivo en caja, día a día"
              detalle="Lo que quedó en la caja al terminar cada día."
              resumen={
                ultimoSaldo && (
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <Cifra valor={ultimoSaldo.saldo} formato={dinero} className="cifras titulo text-3xl" />
                    <span className="text-sm text-ink-2">al cierre del {fechaLarga(ultimoSaldo.fecha)}</span>
                  </p>
                )
              }
              descripcionAccesible={`Efectivo en la caja día a día en el periodo; termina en ${dinero(ultimoSaldo?.saldo ?? 0)}.`}
              tabla={<TablaDatos columnas={['Fecha', 'Saldo']} filas={c.saldo.map((p) => [fechaConAnio(p.fecha), dinero(p.saldo)])} />}
            >
              {c.saldo.length ? <GraficoSaldo puntos={c.saldo} fondo={fondo} colores={colores} /> : <p className="py-10 text-center text-ink-2">Todavía no hay movimientos.</p>}
            </MarcoGrafico>
          </div>
        </div>

        {/* En el celular lo primero es cuánto hay en caja; los indicadores van después. */}
        {indicadoresEnLinea && <div className="mt-6 lg:hidden">{indicadoresEnLinea}</div>}
        {fichas && <div className="mt-4">{fichas}</div>}
        <div className="escalonado mt-4 grid gap-4 lg:grid-cols-12">
          {consejos.length > 0 && (
            <div className="lg:col-span-5">
              <Tarjeta titulo="Para tener en cuenta" detalle="Lo que conviene mirar con estos filtros." className="h-full">
                <ul className="divide-y divide-line">
                  {consejos.slice(0, 5).map((consejo, i) => (
                    <li key={i} className="flex items-start gap-3 py-3 text-sm leading-relaxed text-ink-2 first:pt-0 last:pb-0 [&_strong]:font-semibold [&_strong]:text-ink">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-acento" aria-hidden="true" />
                      <span className="min-w-0 flex-1">{consejo.texto}</span>
                      {consejo.accion && <span className="shrink-0">{consejo.accion}</span>}
                    </li>
                  ))}
                </ul>
              </Tarjeta>
            </div>
          )}
          <div className={consejos.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <MarcoGrafico
              titulo="Entró y se gastó, mes a mes"
              detalle="Lo transferido al banco no es gasto: está en la tabla."
              descripcionAccesible="Barras por mes con lo que entró y lo que se gastó."
              leyenda={<Leyenda elementos={[{ texto: 'Entró', color: colores.ingreso }, { texto: 'Se gastó', color: colores.gasto }]} />}
              tabla={
                <TablaDatos
                  columnas={['Mes', 'Entró', 'Se gastó', 'Resultado', 'Al banco']}
                  filas={c.flujo.map((f) => [mesLargo(f.mes), dinero(f.ingresos), dinero(f.gastos), dineroConSigno(f.resultado), dinero(f.transferencias)])}
                />
              }
            >
              <GraficoFlujo datos={c.flujo} colores={colores} />
            </MarcoGrafico>
          </div>
        </div>
      </Seccion>

      <Seccion id="gastos" titulo="¿En qué se gastó el dinero?" descripcion={`${dinero(t.gastos)} en gastos con estos filtros. Las transferencias al banco no son gasto.`}>
        <div className="escalonado grid gap-4 lg:grid-cols-2">
          <MarcoGrafico
            titulo="Por categoría"
            detalle="Cuánto se llevó cada categoría del total de gastos."
            descripcionAccesible="Gastos por categoría, de mayor a menor."
            tabla={<TablaDatos columnas={['Categoría', 'Total', 'Parte', 'Registros']} filas={c.porCategoria.map((g) => [g.categoria, dinero(g.total), `${Math.round(g.porcentaje * 100)}%`, g.cantidad])} />}
          >
            {c.porCategoria.length ? (
              <RepartoGastos
                variante={estilo.reparto}
                total={t.gastos}
                filas={c.porCategoria.map((g) => ({
                  clave: g.categoria_id,
                  etiqueta: g.categoria,
                  valor: g.total,
                  color: colorDeCategoria(g.categoria_id, c.categoriasGasto, colores),
                  detalle: `${Math.round(g.porcentaje * 100)}%`,
                }))}
              />
            ) : (
              <p className="py-6 text-ink-2">No hay gastos con estos filtros.</p>
            )}
          </MarcoGrafico>
          <MarcoGrafico
            titulo="Mes a mes"
            detalle="Cada barra es un mes, dividida por categoría."
            descripcionAccesible="Gastos de cada mes divididos por categoría."
            leyenda={<Leyenda elementos={seriesGasto.filter((s) => conGastos.has(Number(s.llave.slice(1)))).map((s) => ({ texto: s.nombre, color: s.color }))} />}
            tabla={
              <TablaDatos
                columnas={['Mes', ...c.categoriasGasto.map((cat) => cat.nombre)]}
                filas={c.porMes.map((f) => [mesLargo(String(f.mes)), ...c.categoriasGasto.map((cat) => dinero(Number(f[`c${cat.id}`] ?? 0)))])}
              />
            }
          >
            <GraficoGastosPorMes datos={c.porMes} series={seriesGasto} colores={colores} />
          </MarcoGrafico>
        </div>
        <div className="mt-4">
          <Tarjeta titulo="Los gastos más grandes" detalle="Los cinco montos más altos con estos filtros.">
            {c.grandes.length ? (
              <ol className="divide-y divide-line">
                {c.grandes.map((m, i) => (
                  <li key={m.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-suave text-sm font-semibold text-ink-2">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{m.descripcion || m.categoria}</p>
                      <p className="truncate text-sm text-ink-2">
                        {m.categoria}, {fechaLarga(m.fecha)}
                      </p>
                    </div>
                    <p className="cifras shrink-0 font-semibold text-salida">−{dinero(m.monto)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-ink-2">No hay gastos con estos filtros.</p>
            )}
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion id="ventas" titulo="Ventas" descripcion="Solo la categoría Venta bar. Entregas y donaciones no se cuentan aquí.">
        <div className="escalonado grid grid-cols-2 gap-3 xl:grid-cols-4">
          <IndicadorTarjeta icono={Coins} color="var(--ingreso)" etiqueta="Total vendido" numero={c.ventas.total} formato={dinero} delta={c.tPrevio ? variacion(t.ventas, c.tPrevio.ventas) : null} subirEsBueno />
          <IndicadorTarjeta icono={CalendarDays} color="var(--ingreso)" etiqueta="Días con venta" numero={c.ventas.dias} formato={entero} delta={null} subirEsBueno nota="Con al menos una venta" />
          <IndicadorTarjeta icono={ChartNoAxesColumn} color="var(--ingreso)" etiqueta="Promedio por día" numero={c.ventas.promedioPorDia} formato={dinero} delta={null} subirEsBueno nota="Solo días con venta" />
          <IndicadorTarjeta
            icono={TrendingUp}
            color="var(--ingreso)"
            etiqueta="Mejor día"
            numero={c.ventas.mejorDia?.total ?? 0}
            formato={c.ventas.mejorDia ? dinero : () => '—'}
            delta={null}
            subirEsBueno
            nota={c.ventas.mejorDia ? fechaLarga(c.ventas.mejorDia.fecha) : 'Sin ventas'}
          />
        </div>
        <div className="escalonado mt-4 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MarcoGrafico
              titulo="Por semana"
              detalle="Ventas de lunes a domingo."
              descripcionAccesible="Columnas con las ventas de cada semana."
              tabla={<TablaDatos columnas={['Semana del', 'Ventas']} filas={c.semanas.map((s) => [fechaConAnio(s.semana), dinero(s.total)])} />}
            >
              {c.semanas.length ? <GraficoVentasSemana datos={c.semanas} colores={colores} /> : <p className="py-10 text-center text-ink-2">No hay ventas con estos filtros.</p>}
            </MarcoGrafico>
          </div>
          <div className="lg:col-span-5">
            <MarcoGrafico
              titulo="Por quién vendió"
              detalle={c.vendedores.some((v) => v.vendedor === SIN_VENDEDOR) ? 'Las ventas del cuaderno no anotaban quién vendió.' : undefined}
              descripcionAccesible="Ventas por persona, de mayor a menor."
              tabla={<TablaDatos columnas={['Persona', 'Total', 'Ventas']} filas={c.vendedores.map((v) => [v.vendedor, dinero(v.total), v.ventas])} />}
            >
              {c.vendedores.length ? (
                <BarrasHorizontales
                  filas={c.vendedores.map((v) => ({ clave: v.vendedor, etiqueta: v.vendedor, valor: v.total, color: colores.ingreso, detalle: v.ventas === 1 ? '1 venta' : `${v.ventas} ventas` }))}
                />
              ) : (
                <p className="py-6 text-ink-2">No hay ventas con estos filtros.</p>
              )}
            </MarcoGrafico>
          </div>
        </div>
      </Seccion>

      <Seccion id="banco" titulo="Banco y cierres de caja" descripcion="El efectivo que pasó a la cuenta del bar y cómo cuadró la caja al final de cada día.">
        <div className="escalonado grid gap-4 lg:grid-cols-2">
          <Tarjeta
            titulo="Transferencias al banco"
            detalle={c.transferencias.length ? `${c.transferencias.length === 1 ? '1 transferencia' : `${c.transferencias.length} transferencias`} por ${dinero(t.transferencias)}.` : undefined}
          >
            {c.transferencias.length ? (
              <ul className="divide-y divide-line">
                {c.transferencias.map((m) => (
                  <li key={m.id} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-semibold">{fechaLarga(m.fecha)}</p>
                      {m.descripcion && <p className="text-sm text-ink-2">{m.descripcion}</p>}
                    </div>
                    <p className="cifras shrink-0 font-semibold">{dinero(m.monto)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">No hubo transferencias al banco con estos filtros.</p>
            )}
          </Tarjeta>
          <Tarjeta titulo="Cierres de caja" detalle={c.cierres.length ? `Cuadró ${c.cierres.length - descuadrados} de ${c.cierres.length}.` : undefined}>
            {c.cierres.length ? (
              <>
                {estilo.cierres === 'medidor' && (
                  <div className="mb-4">
                    <Medidor fraccion={(c.cierres.length - descuadrados) / c.cierres.length} color={colores.destacado ?? colores.ingreso}>
                      <Cifra valor={c.cierres.length - descuadrados} formato={entero} className="cifras titulo text-3xl leading-none" />
                      <span className="mt-1 text-xs text-ink-2">de {c.cierres.length} cuadraron</span>
                    </Medidor>
                  </div>
                )}
              <ul className="divide-y divide-line">
                {cierresRecientes.map((ci) => (
                  <li key={ci.id} className="flex items-start justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-semibold">{fechaLarga(ci.fecha)}</p>
                      <p className="text-ink-2">
                        Contado {dinero(ci.contado)}, esperado {dinero(ci.esperado)}
                      </p>
                      {ci.nota && <p className="text-ink-2">{ci.nota}</p>}
                      <p className="text-xs text-muted">{ci.registrado_por}</p>
                    </div>
                    <div className="shrink-0">
                      <ResultadoCierre c={ci} />
                    </div>
                  </li>
                ))}
              </ul>
                {c.cierres.length > cierresRecientes.length && <p className="pt-3 text-xs text-muted">Y {c.cierres.length - cierresRecientes.length} cierres más en el periodo.</p>}
              </>
            ) : (
              <p className="text-ink-2">No hay cierres en este periodo. Se registran con "Registrar", pestaña Cierre, al final de cada día.</p>
            )}
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion id="historial" titulo="Historial" descripcion="Todos los movimientos con estos filtros. Para corregir un error, se anula el movimiento y se registra de nuevo.">
        <Historial movimientos={c.filtrados} filtros={filtros} alCambiarFiltros={alCambiarFiltros} porRevisar={c.porRevisar} anulados={c.anulados} puedeAnular={puedeAnular} alAnular={setAAnular} />
      </Seccion>

      <AnularDialogo
        movimiento={aAnular}
        alCerrar={() => setAAnular(null)}
        alAnular={() => {
          setAAnular(null)
          setAvisoAnulado(true)
          alAnulado()
        }}
      />
    </div>
  )
}
