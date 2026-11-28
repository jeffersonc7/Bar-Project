import { useId, useState, type ReactNode } from 'react'
import { ChartNoAxesColumn, Table2 } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useMenosMovimiento } from '../lib/hooks'
import { dinero, dineroEje, fechaConAnio, fechaCorta, mesCorto, mesLargo } from '../lib/formato'
import { BotonRedondo, Tarjeta } from '../ui'
import type { FilaMensual, FlujoMensual, PuntoSaldo, VentaSemanal } from './calculos'
import type { ColoresGrafico } from './colores'

/* ---------- Piezas comunes ---------- */

interface ItemTooltip {
  name?: string | number
  value?: unknown
  color?: string
}

function ContenidoTooltip({
  active,
  payload,
  label,
  titulo,
  ocultarCeros = false,
}: {
  active?: boolean
  payload?: readonly ItemTooltip[]
  label?: unknown
  titulo: (label: unknown) => string
  ocultarCeros?: boolean
}) {
  if (!active || !payload?.length) return null
  const filas = payload.filter((p) => typeof p.value === 'number' && (!ocultarCeros || p.value !== 0))
  return (
    <div className="cristal-fuerte min-w-44 rounded-xl px-3 py-2 text-sm text-ink">
      <p className="font-semibold">{titulo(label)}</p>
      <ul className="mt-1 space-y-0.5">
        {filas.map((p) => (
          <li key={String(p.name)} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden="true" />
            <span className="text-ink-2">{p.name}</span>
            <span className="cifras ml-auto pl-3 font-semibold">{dinero(p.value as number)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ejeTexto = (c: ColoresGrafico) => ({ fill: c.texto, fontSize: 12 })
const isoDe = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Eje vertical con números redondos (pasos de 1, 2, 2.5 o 5 × 10ⁿ) desde 0. */
export function escalaLimpia(maximo: number, intervalos = 4): { tope: number; marcas: number[] } {
  if (!(maximo > 0)) return { tope: 10, marcas: [0, 5, 10] }
  const bruto = maximo / intervalos
  const potencia = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p >= bruto) ?? 10 * potencia
  const tope = Math.ceil(maximo / paso - 1e-9) * paso
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => Math.round(i * paso * 100) / 100)
  return { tope, marcas }
}

export function Leyenda({ elementos }: { elementos: { texto: string; color: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2">
      {elementos.map((e) => (
        <li key={e.texto} className="flex items-center gap-1.5">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden="true" />
          {e.texto}
        </li>
      ))}
    </ul>
  )
}

/** Tabla equivalente de cada gráfico (accesibilidad y lectura exacta). */
export function TablaDatos({ columnas, filas }: { columnas: string[]; filas: (string | number)[][] }) {
  return (
    <table className="cifras w-full text-sm">
      <thead>
        <tr className="border-b border-line text-left text-ink-2">
          {columnas.map((c, i) => (
            <th key={c} scope="col" className={`py-2 pr-3 font-semibold ${i > 0 ? 'text-right' : ''}`}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f, i) => (
          <tr key={i} className="border-b border-grid last:border-b-0">
            {f.map((celda, j) => (
              <td key={j} className={`py-2 pr-3 ${j > 0 ? 'text-right' : ''}`}>
                {celda}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * Tarjeta de un gráfico: título y contexto a la izquierda y, a la derecha, un botón redondo que cambia
 * el gráfico por su tabla (el nombre del botón no cambia; lo que cambia es `aria-pressed`).
 * `resumen` es la cifra clave en una línea, sobre el gráfico.
 */
export function MarcoGrafico({
  titulo,
  detalle,
  resumen,
  leyenda,
  tabla,
  descripcionAccesible,
  children,
}: {
  titulo: string
  detalle?: ReactNode
  resumen?: ReactNode
  leyenda?: ReactNode
  tabla?: ReactNode
  descripcionAccesible: string
  children: ReactNode
}) {
  const [verTabla, setVerTabla] = useState(false)
  const acciones = tabla ? (
    <BotonRedondo etiqueta="Ver los datos en tabla" aria-pressed={verTabla} onClick={() => setVerTabla((v) => !v)} className={verTabla ? '!bg-ink !text-paper' : ''}>
      {verTabla ? <ChartNoAxesColumn className="size-[18px]" aria-hidden="true" /> : <Table2 className="size-[18px]" aria-hidden="true" />}
    </BotonRedondo>
  ) : undefined

  return (
    <Tarjeta figura titulo={titulo} detalle={detalle} acciones={acciones}>
      {verTabla ? (
        <div className="relative overflow-x-auto">{tabla}</div>
      ) : (
        <>
          {resumen}
          {leyenda}
          <div className="mt-3" role="img" aria-label={descripcionAccesible}>
            {children}
          </div>
        </>
      )}
    </Tarjeta>
  )
}

/* ---------- Saldo de caja en el tiempo ---------- */

export function GraficoSaldo({ puntos, fondo, colores }: { puntos: PuntoSaldo[]; fondo: number | null; colores: ColoresGrafico }) {
  const menos = useMenosMovimiento()
  const gradiente = `relleno-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const datos = puntos.map((p) => ({ t: Date.parse(`${p.fecha}T00:00:00Z`), saldo: p.saldo }))
  const escala = escalaLimpia(Math.max(fondo ?? 0, ...puntos.map((p) => p.saldo)))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={datos} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gradiente} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colores.ingreso} stopOpacity={0.38} />
            <stop offset="100%" stopColor={colores.ingreso} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={colores.grid} />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(t: number) => fechaCorta(isoDe(t))}
          tick={ejeTexto(colores)}
          stroke={colores.eje}
          tickLine={false}
          minTickGap={32}
        />
        <YAxis
          domain={[0, escala.tope]}
          ticks={escala.marcas}
          tickFormatter={dineroEje}
          tick={ejeTexto(colores)}
          stroke={colores.eje}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip cursor={{ stroke: colores.eje }} content={(p) => <ContenidoTooltip {...p} titulo={(t) => fechaConAnio(isoDe(Number(t)))} />} />
        {/* La línea marca desde dónde conviene llevar al banco; la etiqueta no trae la cifra (el fondo es una referencia interna). */}
        {fondo !== null && (
          <ReferenceLine
            y={fondo}
            stroke={colores.texto}
            strokeWidth={1}
            strokeDasharray="5 5"
            label={(props: unknown) => {
              // Etiqueta con contorno del color de la tarjeta: se lee aunque la línea del saldo pase por debajo.
              const { viewBox } = props as { viewBox?: { x: number; y: number } }
              if (!viewBox) return null
              return (
                <text x={viewBox.x + 6} y={viewBox.y - 7} fill={colores.texto} stroke={colores.superficie} strokeWidth={4} paintOrder="stroke" strokeLinejoin="round" fontSize={12} fontWeight={600}>
                  Desde aquí conviene llevar al banco
                </text>
              )
            }}
          />
        )}
        {/* El saldo es escalonado (cierra cada día con su valor): una curva suave inventaría valores intermedios. */}
        <Area
          type="stepAfter"
          dataKey="saldo"
          name="Saldo en caja"
          stroke={colores.ingreso}
          strokeWidth={2.5}
          fill={`url(#${gradiente})`}
          dot={false}
          activeDot={{ r: 5, stroke: colores.superficie, strokeWidth: 2, fill: colores.ingreso }}
          isAnimationActive={!menos} animationDuration={900} animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ---------- Entradas y gastos por mes ---------- */

export function GraficoFlujo({ datos, colores }: { datos: FlujoMensual[]; colores: ColoresGrafico }) {
  const menos = useMenosMovimiento()
  const escala = escalaLimpia(Math.max(0, ...datos.flatMap((d) => [d.ingresos, d.gastos])))
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barGap={3} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={colores.grid} />
        <XAxis dataKey="mes" tickFormatter={mesCorto} tick={ejeTexto(colores)} stroke={colores.eje} tickLine={false} />
        <YAxis
          domain={[0, escala.tope]}
          ticks={escala.marcas}
          tickFormatter={dineroEje}
          tick={ejeTexto(colores)}
          stroke={colores.eje}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip cursor={{ fill: colores.cursor }} content={(p) => <ContenidoTooltip {...p} titulo={(l) => mesLargo(String(l))} />} />
        <Bar dataKey="ingresos" name="Entró" fill={colores.ingreso} radius={[8, 8, 0, 0]} maxBarSize={22} isAnimationActive={!menos} animationDuration={900} animationEasing="ease-out" />
        <Bar dataKey="gastos" name="Se gastó" fill={colores.gasto} radius={[8, 8, 0, 0]} maxBarSize={22} isAnimationActive={!menos} animationDuration={900} animationEasing="ease-out" />
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ---------- Gastos por mes y categoría (apilado) ---------- */

export function GraficoGastosPorMes({
  datos,
  series,
  colores,
}: {
  datos: FilaMensual[]
  series: { llave: string; nombre: string; color: string }[]
  colores: ColoresGrafico
}) {
  const menos = useMenosMovimiento()
  const escala = escalaLimpia(Math.max(0, ...datos.map((fila) => series.reduce((s, serie) => s + Number(fila[serie.llave] ?? 0), 0))))
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={colores.grid} />
        <XAxis dataKey="mes" tickFormatter={mesCorto} tick={ejeTexto(colores)} stroke={colores.eje} tickLine={false} />
        <YAxis
          domain={[0, escala.tope]}
          ticks={escala.marcas}
          tickFormatter={dineroEje}
          tick={ejeTexto(colores)}
          stroke={colores.eje}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip cursor={{ fill: colores.cursor }} content={(p) => <ContenidoTooltip {...p} titulo={(l) => mesLargo(String(l))} ocultarCeros />} />
        {series.map((s) => (
          <Bar key={s.llave} dataKey={s.llave} name={s.nombre} stackId="gastos" fill={s.color} stroke={colores.superficie} strokeWidth={2} maxBarSize={26} isAnimationActive={!menos} animationDuration={900} animationEasing="ease-out" />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ---------- Ventas por semana (columnas con riel gris de fondo) ---------- */

export function GraficoVentasSemana({ datos, colores }: { datos: VentaSemanal[]; colores: ColoresGrafico }) {
  const menos = useMenosMovimiento()
  const escala = escalaLimpia(Math.max(0, ...datos.map((d) => d.total)))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke={colores.grid} />
        <XAxis dataKey="semana" tickFormatter={fechaCorta} tick={ejeTexto(colores)} stroke={colores.eje} tickLine={false} minTickGap={24} />
        <YAxis
          domain={[0, escala.tope]}
          ticks={escala.marcas}
          tickFormatter={dineroEje}
          tick={ejeTexto(colores)}
          stroke={colores.eje}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip cursor={false} content={(p) => <ContenidoTooltip {...p} titulo={(l) => `Semana del ${fechaConAnio(String(l))}`} />} />
        <Bar
          dataKey="total"
          name="Ventas"
          fill={colores.ingreso}
          shape={(p: unknown) => {
            const b = p as { x: number; y: number; width: number; height: number; payload: VentaSemanal }
            const mejor = b.payload.total > 0 && b.payload.total === Math.max(...datos.map((d) => d.total))
            const r = Math.min(8, b.width / 2, Math.max(0, b.height))
            return <rect x={b.x} y={b.y} width={b.width} height={Math.max(0, b.height)} rx={r} fill={mejor ? (colores.destacado ?? colores.ingreso) : colores.ingreso} />
          }}
          radius={[8, 8, 8, 8]}
          maxBarSize={22}
          background={{ fill: colores.riel, radius: 8 }}
          isAnimationActive={!menos} animationDuration={900} animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/* ---------- Reparto: una sola barra segmentada + lista (cada parte frente al total) ---------- */

export function BarraReparto({ filas }: { filas: { clave: string | number; etiqueta: string; valor: number; color: string; detalle?: string }[] }) {
  return (
    <div>
      {/* Cada tramo ocupa su parte del total; el ancho mínimo evita que las partes pequeñas desaparezcan. */}
      <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {filas.map((f) => (
          <span key={f.clave} className="crece-x h-full" style={{ flex: `${f.valor} 1 0`, minWidth: 6, background: f.color }} />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-line">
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

/* ---------- Barras horizontales en HTML (ranking con valor visible, sobre un riel) ---------- */

export function BarrasHorizontales({
  filas,
}: {
  filas: { clave: string | number; etiqueta: string; valor: number; color: string; detalle?: string }[]
}) {
  const maximo = Math.max(0, ...filas.map((f) => f.valor))
  return (
    <ul className="space-y-3.5">
      {filas.map((f) => (
        <li key={f.clave}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: f.color }} aria-hidden="true" />
              <span className="truncate">{f.etiqueta}</span>
            </span>
            <span className="cifras shrink-0 font-semibold">
              {dinero(f.valor)}
              {f.detalle && <span className="ml-2 font-normal text-muted">{f.detalle}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-suave" aria-hidden="true">
            <div className="crece-x h-full rounded-full" style={{ width: `${maximo ? Math.max(1.5, (f.valor / maximo) * 100) : 0}%`, background: f.color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
