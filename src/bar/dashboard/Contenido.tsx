import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useMenosMovimiento } from '../lib/hooks'
import { dinero, dineroConSigno, fechaConAnio, fechaCorta, fechaLarga, mesLargo } from '../lib/formato'
import type { Panel } from '../lib/rpc'
import { aplicarFiltros, rangoAnterior, rangoDeFiltros, textoRango, variacion, type Filtros } from '../panel/filtros'
import { Aviso, Boton, IconoAlerta, IconoOk } from '../ui'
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
  sumarDias,
  totales,
  ultimaFecha,
  ventasPorSemana,
  ventasPorVendedor,
  type Cierre,
  type Movimiento,
  type Rango,
} from './calculos'
import { colorDeCategoria, type ColoresGrafico } from './colores'
import { BarraReparto, BarrasHorizontales, GraficoFlujo, GraficoGastosPorMes, GraficoSaldo, GraficoVentasSemana, Leyenda, MarcoGrafico, TablaDatos } from './graficos'
import { descripcionUtil, Historial, MargenFecha } from './Historial'

function Seccion({
  id,
  titulo,
  descripcion,
  antes,
  principal = false,
  children,
}: {
  id: string
  titulo: string
  descripcion?: ReactNode
  /** Línea pequeña sobre el título (p. ej. el periodo). */
  antes?: ReactNode
  /** La primera sección lleva el título grande de la página. */
  principal?: boolean
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-32 lg:scroll-mt-20">
      {antes && <p className="text-sm text-muted">{antes}</p>}
      <h2
        id={`${id}-titulo`}
        className={`font-serif font-normal tracking-tight ${principal ? 'mt-1 text-[2.3rem] leading-[1.05] sm:text-5xl' : 'text-[1.85rem] leading-tight sm:text-[2.15rem]'}`}
      >
        {titulo}
      </h2>
      {descripcion && <p className="mt-1.5 max-w-2xl text-sm text-ink-2">{descripcion}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Caja({ titulo, detalle, children }: { titulo: string; detalle?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line p-4 sm:p-5">
      <h3 className="font-semibold">{titulo}</h3>
      {detalle && <p className="mt-0.5 text-sm text-ink-2">{detalle}</p>}
      <div className="mt-4">{children}</div>
    </div>
  )
}

/** Indicador neutro: el color va solo en el punto del dato y en la comparación (flecha + texto, nunca solo color). */
function Indicador({
  etiqueta,
  valor,
  delta,
  subirEsBueno,
  comparacion,
  nota,
  punto,
}: {
  etiqueta: string
  valor: string
  delta: number | null
  subirEsBueno: boolean
  /** Contra qué se compara ("los 3 meses anteriores"). */
  comparacion?: string
  nota?: string
  /** Color del dato (el mismo de los gráficos). */
  punto?: string
}) {
  // Sin comparación posible no se dice nada (repetir "sin periodo anterior" solo confundía).
  let pie: ReactNode = nota ? <span className="text-ink-2">{nota}</span> : null
  if (delta !== null && Number.isFinite(delta)) {
    const sube = delta > 0
    const color = delta === 0 ? 'text-ink-2' : sube === subirEsBueno ? 'text-emerald-700' : 'text-red-700'
    const Flecha = sube ? ArrowUpRight : ArrowDownRight
    pie = (
      <span className="flex flex-wrap items-center gap-x-1">
        <span className={`inline-flex items-center font-semibold ${color}`}>
          {delta !== 0 && <Flecha className="size-3.5" aria-hidden="true" />}
          {`${sube ? '+' : ''}${Math.round(delta * 100)}%`}
        </span>
        <span className="text-ink-2">vs. {comparacion ?? 'antes'}</span>
      </span>
    )
  }
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-ink-2">
        {punto && <span className="size-2 shrink-0 rounded-full" style={{ background: punto }} aria-hidden="true" />}
        {etiqueta}
      </p>
      <p className="cifras mt-1.5 text-[1.45rem] leading-tight font-semibold tracking-tight sm:text-[1.65rem]">{valor}</p>
      {pie && <div className="mt-1.5 text-xs">{pie}</div>}
    </div>
  )
}

/** Lista con el número en el margen, como un cuaderno (la misma hoja que la lista de registros). */
function ListaHoja({ items, conBorde = true }: { items: { clave: string | number; contenido: ReactNode }[]; conBorde?: boolean }) {
  return (
    <ol className={`hoja overflow-hidden ${conBorde ? 'rounded-2xl border border-line' : ''}`}>
      {items.map((it, i) => (
        <li key={it.clave} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-baseline border-b border-grid last:border-b-0">
          <span className="text-center font-serif text-lg text-muted">{i + 1}</span>
          <div className="min-w-0 py-3 pr-4 pl-3">{it.contenido}</div>
        </li>
      ))}
    </ol>
  )
}

/** La hoja ocupa todo el ancho de la tarjeta, pegada a sus bordes (sin romper las esquinas redondeadas). */
function HojaEnCaja({ children }: { children: ReactNode }) {
  return <div className="-mx-4 -mb-4 overflow-hidden rounded-b-[calc(1rem-1px)] border-t border-line sm:-mx-5 sm:-mb-5">{children}</div>
}

/** Renglón de hoja con la fecha en el margen. */
function RenglonFecha({ fecha, children, derecha }: { fecha: string; children: ReactNode; derecha: ReactNode }) {
  return (
    <li className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] gap-x-3 border-b border-grid py-3 pr-4 last:border-b-0">
      <MargenFecha fecha={fecha} />
      <div className="min-w-0">{children}</div>
      <div className="pt-0.5">{derecha}</div>
    </li>
  )
}

/** "los 3 meses anteriores": contra qué compara cada indicador. */
function textoComparacion(filtros: Filtros, previo: Rango | null): string | undefined {
  if (!previo?.desde) return undefined
  if (filtros.periodo === '3m' || filtros.periodo === '6m' || filtros.periodo === '12m') return `los ${filtros.periodo.slice(0, -1)} meses anteriores`
  const dias = Math.round((Date.parse(`${previo.hasta}T00:00:00Z`) - Date.parse(`${previo.desde}T00:00:00Z`)) / 864e5) + 1
  return dias === 1 ? 'el día anterior' : `los ${dias} días anteriores`
}

function ResultadoCierre({ c }: { c: Cierre }) {
  if (c.diferencia === 0) {
    return (
      <span className="flex items-center justify-end gap-1.5">
        <IconoOk className="size-4 text-ok" /> Cuadró
      </span>
    )
  }
  return (
    <span className="flex items-center justify-end gap-1.5">
      <IconoAlerta className="size-4 text-alerta" />
      {c.diferencia > 0 ? 'Sobró' : 'Faltó'} <span className="cifras">{dinero(Math.abs(c.diferencia))}</span>
    </span>
  )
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
  alCambiarFiltros = () => {},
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
  /** Los atajos del historial y "Ver cuáles" cambian los mismos filtros del panel. */
  alCambiarFiltros?: (f: Filtros) => void
  /** Avisa qué sección se está viendo (para marcarla en la navegación). */
  alVerSeccion?: (id: string) => void
}) {
  const [aAnular, setAAnular] = useState<Movimiento | null>(null)
  const [avisoAnulado, setAvisoAnulado] = useState(false)
  const menosMovimiento = useMenosMovimiento()
  const raiz = useRef<HTMLDivElement>(null)
  const rango = useMemo(() => rangoDeFiltros(filtros, hoy), [filtros, hoy])

  // Marca la sección visible. Vive aquí (y no en el panel) porque este contenido carga aparte:
  // desde el panel el observador se enganchaba antes de que existieran las secciones.
  useEffect(() => {
    const el = raiz.current
    if (!alVerSeccion || !el || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.find((e) => e.isIntersecting)
        if (visible) alVerSeccion(visible.target.id)
      },
      { rootMargin: '-20% 0px -70% 0px' },
    )
    el.querySelectorAll('section[id]').forEach((s) => observador.observe(s))
    return () => observador.disconnect()
  }, [alVerSeccion])

  const c = useMemo(() => {
    const todos = panel.movimientos
    const filtrados = aplicarFiltros(todos, filtros, rango)
    const previo = rangoAnterior(rango)
    const anteriores = previo ? aplicarFiltros(todos, filtros, previo) : null
    const validos = todos.filter((m) => !m.anulado)
    const ultima = ultimaFecha(validos)
    // En "Todo" los gráficos llegan hasta el último registro: los meses vacíos hasta hoy solo apretaban las barras.
    const rangoGraficos: Rango = filtros.periodo === 'todo' && ultima && ultima < rango.hasta ? { ...rango, hasta: ultima } : rango
    const meses = mesesDelRango(rangoGraficos, todos)
    const categoriasGasto = panel.categorias.filter((cat) => cat.tipo === 'gasto')
    const ayer = sumarDias(hoy, -1)
    const conCierre = new Set(panel.cierres.map((ci) => ci.fecha))
    return {
      filtrados,
      previo,
      recortado: rangoGraficos !== rango,
      categoriasGasto,
      t: totales(filtrados),
      // Sin movimientos en el periodo no se compara (evita un "−100%" que solo confunde).
      tPrevio: anteriores && filtrados.length > 0 ? totales(anteriores) : null,
      porCategoria: gastosPorCategoria(filtrados),
      porMes: gastosPorMes(filtrados, meses, categoriasGasto),
      flujo: flujoPorMes(filtrados, meses),
      // El saldo es de toda la caja: no depende de los filtros de tipo o categoría.
      saldo: saldoEnRango(todos, rangoGraficos),
      semanas: ventasPorSemana(filtrados, rangoGraficos),
      vendedores: ventasPorVendedor(filtrados),
      ventas: resumenVentas(filtrados),
      grandes: gastosMasGrandes(filtrados),
      transferencias: filtrados.filter((m) => m.tipo === 'transferencia' && !m.anulado).sort((a, b) => b.fecha.localeCompare(a.fecha)),
      cierres: panel.cierres.filter((ci) => (rango.desde === null || ci.fecha >= rango.desde) && ci.fecha <= rango.hasta),
      porRevisar: filtrados.filter((m) => m.revisar && !m.anulado).length,
      anulados: todos.filter((m) => m.anulado && (rango.desde === null || m.fecha >= rango.desde) && m.fecha <= rango.hasta).length,
      // Cierre de caja (independiente de los filtros): lo que falta hacer.
      registrosHoy: validos.filter((m) => m.fecha === hoy).length,
      cierreHoy: conCierre.has(hoy),
      ayerSinCierre: validos.some((m) => m.fecha === ayer) && !conCierre.has(ayer),
      ultima,
    }
  }, [panel, filtros, rango, hoy])

  const efectivo = Math.round((panel.caja.efectivo_en_caja + netoPendiente) * 100) / 100
  const fondo = panel.caja.fondo_caja
  const paraTransferir = Math.max(0, Math.round((efectivo - fondo) * 100) / 100)
  const t = c.t
  const seriesGasto = c.categoriasGasto.map((cat) => ({ llave: `c${cat.id}`, nombre: cat.nombre, color: colorDeCategoria(cat.id, c.categoriasGasto, colores) }))
  const conGastos = new Set(c.porCategoria.map((g) => g.categoria_id))
  const sinDatos = c.filtrados.length === 0
  const descuadrados = c.cierres.filter((ci) => ci.diferencia !== 0).length

  const comparacion = textoComparacion(filtros, c.previo)
  const irA = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: menosMovimiento ? 'auto' : 'smooth', block: 'start' })
  const verPorRevisar = () => {
    alCambiarFiltros({ ...filtros, soloRevisar: true })
    irA('historial')
  }

  // Lo que conviene mirar para decidir: primero lo que hay que hacer, luego lo que dicen los datos filtrados.
  const consejos: ReactNode[] = []
  if (c.ayerSinCierre) consejos.push(<>Ayer hubo registros y <strong>quedó sin cierre de caja</strong>. Se hace con «Registrar», pestaña Cierre.</>)
  if (c.registrosHoy && !c.cierreHoy) consejos.push(<>Hoy van <strong>{c.registrosHoy === 1 ? '1 registro' : `${c.registrosHoy} registros`}</strong>. Al final del día falta el cierre de caja («Registrar», pestaña Cierre).</>)
  if (paraTransferir > 0) consejos.push(<>Conviene transferir <strong>{dinero(paraTransferir)}</strong> al banco: hay más efectivo en caja del que hace falta tener.</>)
  if (c.porRevisar)
    consejos.push(
      <>
        <strong>{c.porRevisar}</strong> {c.porRevisar === 1 ? 'registro tiene' : 'registros tienen'} datos por revisar.{' '}
        {!filtros.soloRevisar && (
          <Boton variante="texto" className="!min-h-0 text-sm" onClick={verPorRevisar}>
            Ver cuáles
          </Boton>
        )}
      </>,
    )
  if (c.anulados) consejos.push(<><strong>{c.anulados}</strong> {c.anulados === 1 ? 'registro anulado' : 'registros anulados'} en estas fechas: no cuentan en la caja y se ven tachados en el historial.</>)
  const mayor = c.porCategoria[0]
  if (mayor) consejos.push(<><strong>{mayor.categoria}</strong> se lleva el {Math.round(mayor.porcentaje * 100)}% de los gastos ({dinero(mayor.total)}).</>)
  if (c.tPrevio && c.tPrevio.resultado !== 0) {
    const dif = Math.round((t.resultado - c.tPrevio.resultado) * 100) / 100
    consejos.push(<>El resultado {dif >= 0 ? 'mejoró' : 'bajó'} <strong>{dinero(Math.abs(dif))}</strong> frente a {comparacion ?? 'antes'}.</>)
  }
  if (c.ventas.mejorDia) consejos.push(<>El mejor día de ventas fue el {fechaLarga(c.ventas.mejorDia.fecha)}, con <strong>{dinero(c.ventas.mejorDia.total)}</strong>.</>)
  if (descuadrados) consejos.push(<><strong>{descuadrados}</strong> {descuadrados === 1 ? 'cierre no cuadró' : 'cierres no cuadraron'}; las notas están en Banco y cierres.</>)

  const saldoFinal = c.saldo.at(-1)
  const saldoMaximo = c.saldo.reduce<(typeof c.saldo)[number] | null>((max, p) => (max === null || p.saldo > max.saldo ? p : max), null)
  // En "Todo" los gráficos terminan en el último registro: se dice una vez, arriba.
  const ultimoRegistro = c.recortado && c.ultima ? ` · último registro: ${fechaConAnio(c.ultima)}` : ''
  const estadoCierreHoy = c.cierreHoy ? 'Hoy ya se hizo el cierre.' : c.registrosHoy ? 'Hoy falta el cierre de caja (al final del día).' : 'Hoy no hay registros: no hace falta cierre.'

  return (
    <div ref={raiz} className="space-y-14 sm:space-y-16">
      <Seccion id="resumen" titulo="Así va la caja" antes={`${textoRango(rango)}${ultimoRegistro}`} principal>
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

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl bg-ink p-6 text-white sm:p-7 lg:col-span-5">
            <div>
              <p className="text-sm font-medium text-stone-300">Efectivo en caja</p>
              <p className="cifras mt-2 text-[3.4rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{dinero(efectivo)}</p>
              {pendientes > 0 && <p className="mt-2 text-sm text-stone-300">Incluye {pendientes === 1 ? '1 registro' : `${pendientes} registros`} por enviar.</p>}
            </div>
            {paraTransferir > 0 ? (
              <div className="mt-8 flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-white/10 px-4 py-3">
                <p className="text-sm text-stone-200">Recomendado transferir al banco</p>
                <p className="cifras text-2xl font-semibold">{dinero(paraTransferir)}</p>
              </div>
            ) : (
              <p className="mt-8 rounded-xl bg-white/10 px-4 py-3 text-sm text-stone-200">Todavía no hace falta transferir al banco.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-7">
            <Indicador etiqueta="Entró" punto={colores.ingreso} valor={dinero(t.ingresos)} delta={c.tPrevio ? variacion(t.ingresos, c.tPrevio.ingresos) : null} comparacion={comparacion} subirEsBueno />
            <Indicador etiqueta="Se gastó" punto={colores.gasto} valor={dinero(t.gastos)} delta={c.tPrevio ? variacion(t.gastos, c.tPrevio.gastos) : null} comparacion={comparacion} subirEsBueno={false} />
            <Indicador
              etiqueta="Resultado"
              valor={dineroConSigno(t.resultado)}
              delta={c.tPrevio ? variacion(t.resultado, Math.abs(c.tPrevio.resultado)) : null}
              comparacion={comparacion}
              subirEsBueno
              nota="Lo que entró menos lo que se gastó"
            />
            <Indicador etiqueta="Al banco" punto="#a8a29e" valor={dinero(t.transferencias)} delta={null} subirEsBueno nota="Transferido en estas fechas" />
          </div>
        </div>

        {consejos.length > 0 && (
          <div className="mt-8">
            <h3 className="font-serif text-xl">Para tener en cuenta</h3>
            <div className="mt-3 text-sm leading-relaxed text-ink-2 [&_strong]:font-semibold [&_strong]:text-ink">
              <ListaHoja items={consejos.slice(0, 5).map((texto, i) => ({ clave: i, contenido: texto }))} />
            </div>
          </div>
        )}

        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <MarcoGrafico
            titulo="Efectivo en caja, día a día"
            detalle="Lo que había al final de cada día."
            cifra={saldoFinal ? dinero(saldoFinal.saldo) : undefined}
            contexto={
              saldoFinal &&
              `al ${fechaCorta(saldoFinal.fecha)}${saldoMaximo && saldoMaximo.saldo > saldoFinal.saldo ? `; el más alto fue ${dinero(saldoMaximo.saldo)} (${fechaCorta(saldoMaximo.fecha)})` : ''}`
            }
            descripcionAccesible={`Efectivo en caja día a día; termina en ${dinero(c.saldo.at(-1)?.saldo ?? 0)}.`}
            leyenda={
              <Leyenda
                elementos={[
                  { texto: 'Efectivo en caja', color: colores.ingreso, trazo: 'linea' },
                  { texto: 'Desde aquí conviene llevar al banco', color: colores.texto, trazo: 'discontinua' },
                ]}
              />
            }
            tabla={<TablaDatos columnas={['Fecha', 'Saldo']} filas={c.saldo.map((p) => [fechaConAnio(p.fecha), dinero(p.saldo)])} />}
          >
            {c.saldo.length ? <GraficoSaldo puntos={c.saldo} fondo={fondo} colores={colores} /> : <p className="py-10 text-center text-ink-2">Todavía no hay movimientos.</p>}
          </MarcoGrafico>
          <MarcoGrafico
            titulo="Entró y se gastó, mes a mes"
            detalle="Lo transferido al banco no es gasto: está en la tabla."
            cifra={dineroConSigno(t.resultado)}
            contexto="de resultado en estas fechas"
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
      </Seccion>

      <Seccion id="gastos" titulo="¿En qué se gastó el dinero?" descripcion="Las transferencias al banco no son gasto: el dinero sigue siendo del bar.">
        <div className="grid gap-4 lg:grid-cols-2">
          <MarcoGrafico
            titulo="Por categoría"
            detalle="Cómo se repartió todo lo gastado."
            cifra={dinero(t.gastos)}
            contexto={c.porCategoria.length ? `en gastos, ${c.porCategoria.length === 1 ? '1 categoría' : `${c.porCategoria.length} categorías`}` : 'en gastos'}
            descripcionAccesible="Gastos por categoría, de mayor a menor."
            tabla={<TablaDatos columnas={['Categoría', 'Total', 'Parte', 'Registros']} filas={c.porCategoria.map((g) => [g.categoria, dinero(g.total), `${Math.round(g.porcentaje * 100)}%`, g.cantidad])} />}
          >
            {c.porCategoria.length ? (
              <BarraReparto
                filas={c.porCategoria.map((g) => ({
                  clave: g.categoria_id,
                  etiqueta: g.categoria,
                  valor: g.total,
                  parte: g.porcentaje,
                  color: colorDeCategoria(g.categoria_id, c.categoriasGasto, colores),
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
          <Caja titulo="Los gastos más grandes" detalle="Los cinco montos más altos con estos filtros.">
            {c.grandes.length ? (
              <HojaEnCaja>
                <ListaHoja
                  conBorde={false}
                  items={c.grandes.map((m) => ({
                    clave: m.id,
                    contenido: (
                      <div className="flex items-baseline gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{descripcionUtil(m) ?? m.categoria}</p>
                          <p className="truncate text-sm text-ink-2">
                            {descripcionUtil(m) ? `${m.categoria}, ` : ''}
                            {fechaLarga(m.fecha)}
                          </p>
                        </div>
                        <p className="cifras shrink-0 font-semibold text-salida">−{dinero(m.monto)}</p>
                      </div>
                    ),
                  }))}
                />
              </HojaEnCaja>
            ) : (
              <p className="text-ink-2">No hay gastos con estos filtros.</p>
            )}
          </Caja>
        </div>
      </Seccion>

      <Seccion
        id="ventas"
        titulo="Ventas"
        descripcion={
          t.ingresos > c.ventas.total
            ? `Solo lo de Venta bar. Por eso es menos que lo que «Entró» (${dinero(t.ingresos)}), que también suma entregas, donaciones y otros ingresos.`
            : 'Solo lo de Venta bar.'
        }
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Indicador etiqueta="Total vendido" valor={dinero(c.ventas.total)} delta={c.tPrevio ? variacion(t.ventas, c.tPrevio.ventas) : null} comparacion={comparacion} subirEsBueno />
          <Indicador etiqueta="Días con venta" valor={String(c.ventas.dias)} delta={null} subirEsBueno nota="Con al menos una venta" />
          <Indicador etiqueta="Promedio por día" valor={dinero(c.ventas.promedioPorDia)} delta={null} subirEsBueno nota="Solo días con venta" />
          <Indicador
            etiqueta="Mejor día"
            valor={c.ventas.mejorDia ? dinero(c.ventas.mejorDia.total) : '—'}
            delta={null}
            subirEsBueno
            nota={c.ventas.mejorDia ? fechaLarga(c.ventas.mejorDia.fecha) : 'Sin ventas'}
          />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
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
              tabla={<TablaDatos columnas={['Persona', 'Total', 'Ventas']} filas={c.vendedores.map((v) => [v.vendedor === SIN_VENDEDOR ? 'No se anotó' : v.vendedor, dinero(v.total), v.ventas])} />}
            >
              {c.vendedores.length ? (
                <BarrasHorizontales
                  filas={c.vendedores.map((v) => ({
                    clave: v.vendedor,
                    etiqueta: v.vendedor === SIN_VENDEDOR ? 'No se anotó' : v.vendedor,
                    valor: v.total,
                    color: colores.ingreso,
                    detalle: v.ventas === 1 ? '1 venta' : `${v.ventas} ventas`,
                  }))}
                />
              ) : (
                <p className="py-6 text-ink-2">No hay ventas con estos filtros.</p>
              )}
            </MarcoGrafico>
          </div>
        </div>
      </Seccion>

      <Seccion id="banco" titulo="Banco y cierres de caja" descripcion="El efectivo que pasó a la cuenta del bar y cómo cuadró la caja al final de cada día.">
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja
            titulo="Transferencias al banco"
            detalle={c.transferencias.length ? `${c.transferencias.length === 1 ? '1 transferencia' : `${c.transferencias.length} transferencias`} por ${dinero(t.transferencias)}.` : undefined}
          >
            {c.transferencias.length ? (
              <HojaEnCaja>
                <ol className="hoja">
                  {c.transferencias.map((m) => (
                    <RenglonFecha key={m.id} fecha={m.fecha} derecha={<p className="cifras font-semibold">{dinero(m.monto)}</p>}>
                      <p className="font-medium">{m.descripcion || 'Transferencia'}</p>
                      <p className="text-xs text-muted">{m.fuente === 'cuaderno' ? 'Anotado en el cuaderno' : `Lo registró ${m.registrado_por}`}</p>
                    </RenglonFecha>
                  ))}
                </ol>
              </HojaEnCaja>
            ) : (
              <p className="text-ink-2">No hubo transferencias al banco con estos filtros.</p>
            )}
          </Caja>
          <Caja titulo="Cierres de caja" detalle={`${estadoCierreHoy}${c.cierres.length ? ` Cuadró ${c.cierres.length - descuadrados} de ${c.cierres.length}.` : ''}`}>
            {c.cierres.length ? (
              <HojaEnCaja>
                <ol className="hoja text-sm">
                  {c.cierres.map((ci) => (
                    <RenglonFecha
                      key={ci.id}
                      fecha={ci.fecha}
                      derecha={
                        <div className="font-semibold">
                          <ResultadoCierre c={ci} />
                        </div>
                      }
                    >
                      <p className="text-ink-2">
                        Contado {dinero(ci.contado)}, esperado {dinero(ci.esperado)}
                      </p>
                      {ci.nota && <p className="text-ink-2">{ci.nota}</p>}
                      <p className="text-xs text-muted">Lo cerró {ci.registrado_por}</p>
                    </RenglonFecha>
                  ))}
                </ol>
              </HojaEnCaja>
            ) : (
              <p className="text-ink-2">Todavía no hay cierres en estas fechas. Se hacen con «Registrar», pestaña Cierre, al final de cada día.</p>
            )}
          </Caja>
        </div>
      </Seccion>

      <Seccion id="historial" titulo="Historial" descripcion="Todos los registros con estos filtros. Para corregir un error, se anula el registro y se hace de nuevo.">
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
