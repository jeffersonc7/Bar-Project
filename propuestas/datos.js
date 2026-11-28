// Datos de EJEMPLO del bar para las maquetas de las propuestas (los mismos números en todas, para
// comparar con justicia). 200 días de movimientos verosímiles; nada sale a internet ni toca la base real.

const ZONA = 'America/Guayaquil'
const FONDO = 150
export const PERSONAS = ['Efrén', 'Viviana', 'Anahí', 'Saidy', 'Yaque']
export const CLAVE_DEMO = '1234'

export const CATEGORIAS = [
  { id: 1, nombre: 'Venta bar', corto: 'Ventas', tipo: 'ingreso' },
  { id: 2, nombre: 'Entrega', corto: 'Entregas', tipo: 'ingreso' },
  { id: 3, nombre: 'Donación', corto: 'Donaciones', tipo: 'ingreso' },
  { id: 4, nombre: 'Otro ingreso', corto: 'Otro ingreso', tipo: 'ingreso' },
  { id: 5, nombre: 'Compras (factura)', corto: 'Compras', tipo: 'gasto' },
  { id: 6, nombre: 'Refrigerio (pan, pasteles, colas)', corto: 'Refrigerio', tipo: 'gasto' },
  { id: 7, nombre: 'Eventos y celebraciones (agasajos)', corto: 'Eventos', tipo: 'gasto' },
  { id: 8, nombre: 'Materiales (palas, cuadernos, papeles)', corto: 'Materiales', tipo: 'gasto' },
  { id: 9, nombre: 'Pagos a personas', corto: 'Pagos', tipo: 'gasto' },
  { id: 10, nombre: 'Otro gasto', corto: 'Otro gasto', tipo: 'gasto' },
  { id: 11, nombre: 'Transferencia al banco', corto: 'Banco', tipo: 'transferencia' },
]
const categoria = (id) => CATEGORIAS.find((c) => c.id === id)

const r2 = (n) => Math.round(n * 100) / 100
export const hoyEnBar = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date())
export const sumarDias = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const diaSemana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay() // 0 = domingo

/* ---------- Formatos (español de Ecuador, dólares) ---------- */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const dinero = (n) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const dineroConSigno = (n) => (n > 0 ? `+${dinero(n)}` : dinero(n))
export const dineroCorto = (n) => (Math.abs(n) >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}K` : `$${Math.round(n)}`)
export const porcentaje = (f) => `${f > 0 ? '+' : ''}${Math.round(f * 100)}%`
export const fechaCorta = (iso) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]}`
export const fechaLarga = (iso) => `${DIAS[diaSemana(iso)]}, ${Number(iso.slice(8, 10))} de ${MESES_LARGOS[Number(iso.slice(5, 7)) - 1]}`
export const mesCorto = (mes) => MESES[Number(mes.slice(5, 7)) - 1]
export const iniciales = (nombre) => nombre.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()

/* ---------- Movimientos de ejemplo ---------- */
function azar(semilla) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function generar() {
  const rnd = azar(20261128)
  const entre = (a, b) => r2(a + rnd() * (b - a))
  const elegir = (xs) => xs[Math.floor(rnd() * xs.length)]
  const hoy = hoyEnBar()
  const movs = []
  const cierres = []
  let id = 1
  let caja = 0
  const agregar = (fecha, catId, monto, extra = {}) => {
    const cat = categoria(catId)
    const m = { id: id++, fecha, categoria_id: catId, categoria: cat.nombre, corto: cat.corto, tipo: cat.tipo, monto, descripcion: null, vendedor: null, persona: elegir(PERSONAS), revisar: false, nota: null, anulado: false, ...extra }
    movs.push(m)
    if (!m.anulado) caja = r2(caja + (cat.tipo === 'ingreso' ? monto : -monto))
  }
  const DIAS_ATRAS = 200
  agregar(sumarDias(hoy, -DIAS_ATRAS), 4, 180, { descripcion: 'Saldo que venía del cuaderno', persona: 'Cuaderno' })
  agregar(sumarDias(hoy, -DIAS_ATRAS + 2), 2, 64.5, { descripcion: 'Sra. Narcisa', persona: 'Cuaderno', revisar: true, nota: 'El monto está borroso en el cuaderno' })
  agregar(sumarDias(hoy, -DIAS_ATRAS + 5), 5, 38.4, { descripcion: 'Factura 0098', persona: 'Cuaderno', revisar: true, nota: 'No se anotó a qué proveedor' })
  for (let i = DIAS_ATRAS - 1; i >= 0; i--) {
    const fecha = sumarDias(hoy, -i)
    const dia = diaSemana(fecha)
    if (dia === 0) continue
    const base = [0, 46, 58, 62, 70, 128, 152][dia]
    const turnos = dia >= 5 ? 2 : 1
    for (let k = 0; k < turnos; k++) {
      const v = elegir(PERSONAS)
      agregar(fecha, 1, entre((base / turnos) * 0.75, (base / turnos) * 1.3), { vendedor: v, persona: v })
    }
    if (i % 12 === 3) agregar(fecha, 2, entre(40, 110), { descripcion: elegir(['Sra. Narcisa', 'Comité de padres', 'Don Lucho']) })
    if (i === 47 || i === 9) agregar(fecha, 3, entre(20, 45), { descripcion: 'Donación del barrio' })
    if (dia === 1 || dia === 4) agregar(fecha, 5, entre(55, 135), { descripcion: `Factura ${String(100 + (DIAS_ATRAS - i)).padStart(4, '0')}` })
    if (dia === 3 || dia === 6) agregar(fecha, 6, entre(6, 18), { descripcion: elegir(['Pan y colas', 'Pasteles', 'Colas para la tarde']) })
    if (i % 30 === 11) agregar(fecha, 7, entre(40, 95), { descripcion: elegir(['Agasajo de cumpleaños', 'Día de la madre', 'Campeonato']) })
    if (i % 20 === 6) agregar(fecha, 8, entre(10, 34), { descripcion: elegir(['Cuadernos y cartulinas', 'Palas y borradores']) })
    if (fecha.endsWith('-15') || fecha.endsWith('-30')) agregar(fecha, 9, entre(80, 120), { descripcion: elegir(['Yaque', 'Ayudante de cocina']) })
    if (i % 26 === 13) agregar(fecha, 10, entre(5, 22), { descripcion: elegir(['Gas', 'Fundas', 'Hielo']) })
    if (i === 38) agregar(fecha, 5, 92.4, { descripcion: 'Factura 0141', anulado: true, nota: 'Se registró dos veces' })
    if (dia === 6 && caja > 420) agregar(fecha, 11, Math.floor((caja - 170) / 10) * 10, { descripcion: 'Depósito en la cuenta del bar' })
    if (i < 21) {
      const r = rnd()
      const diferencia = r < 0.8 ? 0 : r2((r < 0.9 ? -1 : 1) * entre(0.25, 4.5))
      cierres.push({ fecha, contado: r2(caja + diferencia), esperado: caja, diferencia, nota: diferencia === 0 ? null : diferencia < 0 ? 'Faltó cambio' : 'Sobró de una propina', persona: elegir(PERSONAS) })
    }
  }
  if (caja < 260) agregar(hoy, 1, r2(300 - caja), { vendedor: 'Anahí', persona: 'Anahí' })
  return { movs, cierres, siguienteId: () => id++ }
}

/* ---------- Cálculos que muestran las maquetas ---------- */
function rangoTresMeses(hoy) {
  const [a, m] = hoy.split('-').map(Number)
  const total = a * 12 + (m - 1) - 2
  const desde = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
  const dias = Math.round((Date.parse(hoy) - Date.parse(desde)) / 864e5) + 1
  const hastaPrevio = sumarDias(desde, -1)
  return { desde, hasta: hoy, previo: { desde: sumarDias(hastaPrevio, -(dias - 1)), hasta: hastaPrevio } }
}

function totales(lista) {
  const t = { entro: 0, gasto: 0, alBanco: 0, ventas: 0 }
  for (const m of lista) {
    if (m.tipo === 'ingreso') t.entro += m.monto
    if (m.tipo === 'gasto') t.gasto += m.monto
    if (m.tipo === 'transferencia') t.alBanco += m.monto
    if (m.categoria_id === 1) t.ventas += m.monto
  }
  for (const k of Object.keys(t)) t[k] = r2(t[k])
  return { ...t, resultado: r2(t.entro - t.gasto) }
}

function calcular(estado) {
  const hoy = hoyEnBar()
  const rango = rangoTresMeses(hoy)
  const activos = estado.movs.filter((m) => !m.anulado)
  const enRango = (r) => (m) => m.fecha >= r.desde && m.fecha <= r.hasta
  const actuales = activos.filter(enRango(rango))
  const previos = activos.filter(enRango(rango.previo))
  const t = totales(actuales)
  const tp = totales(previos)
  const variacion = (a, b) => (b ? (a - b) / Math.abs(b) : null)

  const efectivo = r2(activos.reduce((s, m) => s + (m.tipo === 'ingreso' ? m.monto : -m.monto), 0))

  const gastos = actuales.filter((m) => m.tipo === 'gasto')
  const porCat = new Map()
  for (const m of gastos) porCat.set(m.categoria_id, (porCat.get(m.categoria_id) ?? 0) + m.monto)
  const porCategoria = [...porCat.entries()]
    .map(([id, total]) => ({ id, nombre: categoria(id).nombre, corto: categoria(id).corto, total: r2(total), parte: t.gasto ? total / t.gasto : 0 }))
    .sort((a, b) => b.total - a.total)
    .map((c, i) => ({ ...c, indice: i }))

  // Semanas (de lunes a domingo) con lo vendido.
  const semanas = new Map()
  for (const m of actuales.filter((x) => x.categoria_id === 1)) {
    const lunes = sumarDias(m.fecha, -((diaSemana(m.fecha) + 6) % 7))
    semanas.set(lunes, (semanas.get(lunes) ?? 0) + m.monto)
  }
  const ventasSemana = [...semanas.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([semana, total]) => ({ semana, total: r2(total) }))

  // Semana a semana (de lunes a domingo): entró, se gastó y quedó.
  const lunesDe = (f) => sumarDias(f, -((diaSemana(f) + 6) % 7))
  const porSemana = new Map()
  for (const m of actuales) {
    const l = lunesDe(m.fecha)
    const f = porSemana.get(l) ?? { semana: l, ingresos: 0, gastos: 0 }
    if (m.tipo === 'ingreso') f.ingresos += m.monto
    if (m.tipo === 'gasto') f.gastos += m.monto
    porSemana.set(l, f)
  }
  const flujoSemanal = [...porSemana.values()]
    .sort((a, b) => a.semana.localeCompare(b.semana))
    .map((f) => ({ semana: f.semana, corto: fechaCorta(f.semana), ingresos: r2(f.ingresos), gastos: r2(f.gastos), resultado: r2(f.ingresos - f.gastos) }))

  // Mes a mes.
  const meses = new Map()
  for (const m of actuales) {
    const mes = m.fecha.slice(0, 7)
    const f = meses.get(mes) ?? { mes, ingresos: 0, gastos: 0, transferencias: 0 }
    if (m.tipo === 'ingreso') f.ingresos += m.monto
    if (m.tipo === 'gasto') f.gastos += m.monto
    if (m.tipo === 'transferencia') f.transferencias += m.monto
    meses.set(mes, f)
  }
  const flujoMensual = [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map((f) => ({ ...f, ingresos: r2(f.ingresos), gastos: r2(f.gastos), transferencias: r2(f.transferencias), resultado: r2(f.ingresos - f.gastos), corto: mesCorto(f.mes) }))

  // Efectivo al cierre de cada día del periodo.
  let saldo = r2(activos.filter((m) => m.fecha < rango.desde).reduce((s, m) => s + (m.tipo === 'ingreso' ? m.monto : -m.monto), 0))
  const saldoDiario = []
  for (let f = rango.desde; f <= hoy; f = sumarDias(f, 1)) {
    for (const m of activos) if (m.fecha === f) saldo = r2(saldo + (m.tipo === 'ingreso' ? m.monto : -m.monto))
    saldoDiario.push({ fecha: f, saldo })
  }

  // Ventas por persona y por día.
  const porPersona = new Map()
  const porDia = new Map()
  for (const m of actuales.filter((x) => x.categoria_id === 1)) {
    const p = porPersona.get(m.vendedor) ?? { nombre: m.vendedor, total: 0, ventas: 0 }
    p.total += m.monto
    p.ventas += 1
    porPersona.set(m.vendedor, p)
    porDia.set(m.fecha, (porDia.get(m.fecha) ?? 0) + m.monto)
  }
  const semanasOrden = ventasSemana.map((s) => s.semana)
  const semanasDe = (nombre) => semanasOrden.map((l) => r2(actuales.filter((m) => m.categoria_id === 1 && m.vendedor === nombre && lunesDe(m.fecha) === l).reduce((t, m) => t + m.monto, 0)))
  const vendedores = [...porPersona.values()].map((p) => ({ ...p, total: r2(p.total), iniciales: iniciales(p.nombre), semanas: semanasDe(p.nombre) })).sort((a, b) => b.total - a.total)
  const mejor = [...porDia.entries()].sort(([, a], [, b]) => b - a)[0]
  const ventasResumen = {
    total: t.ventas,
    dias: porDia.size,
    promedio: porDia.size ? r2(t.ventas / porDia.size) : 0,
    mejorDia: mejor ? { fecha: mejor[0], total: r2(mejor[1]) } : null,
  }

  const deHoy = activos.filter((m) => m.fecha === hoy)
  const cierresRango = estado.cierres.filter((c) => c.fecha >= rango.desde)
  const formatoMov = (m) => ({
    id: m.id,
    fecha: m.fecha,
    categoria: m.categoria,
    corto: m.corto,
    tipo: m.tipo,
    monto: m.monto,
    detalle: m.descripcion ?? (m.vendedor ? `Vendió ${m.vendedor}` : ''),
    persona: m.persona,
    iniciales: iniciales(m.persona),
    revisar: m.revisar,
    nota: m.nota,
    anulado: m.anulado,
  })

  return {
    hoy,
    rango: { desde: rango.desde, hasta: hoy, texto: `Del ${fechaCorta(rango.desde)} al ${fechaCorta(hoy)}` },
    caja: { efectivo, fondo: FONDO, paraTransferir: Math.max(0, r2(efectivo - FONDO)) },
    totales: t,
    deltas: { entro: variacion(t.entro, tp.entro), gasto: variacion(t.gasto, tp.gasto), resultado: variacion(t.resultado, tp.resultado), ventas: variacion(t.ventas, tp.ventas) },
    porCategoria,
    ventasSemana,
    flujoMensual,
    flujoSemanal,
    saldoDiario,
    vendedores,
    ventasResumen,
    hoyResumen: {
      ventas: r2(deHoy.filter((m) => m.categoria_id === 1).reduce((s, m) => s + m.monto, 0)),
      gastos: r2(deHoy.filter((m) => m.tipo === 'gasto').reduce((s, m) => s + m.monto, 0)),
      movimientos: deHoy.length,
    },
    ultimos: [...estado.movs].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id).slice(0, 14).map(formatoMov),
    porRevisar: estado.movs.filter((m) => m.revisar && !m.anulado).map(formatoMov),
    anulados: estado.movs.filter((m) => m.anulado).map(formatoMov),
    cierres: {
      total: cierresRango.length,
      cuadraron: cierresRango.filter((c) => c.diferencia === 0).length,
      lista: [...cierresRango].sort((a, b) => b.fecha.localeCompare(a.fecha)),
    },
    transferencias: actuales.filter((m) => m.tipo === 'transferencia').sort((a, b) => b.fecha.localeCompare(a.fecha)).map(formatoMov),
    personas: PERSONAS,
    categoriasGasto: CATEGORIAS.filter((c) => c.tipo === 'gasto'),
  }
}

/** Crea la demo: datos calculados + registrar() para agregar un movimiento (ventas o gastos). */
export function crearDemo() {
  const estado = generar()
  let datos = calcular(estado)
  return {
    get datos() {
      return datos
    },
    registrar({ categoriaId, monto, persona, descripcion = null }) {
      const cat = categoria(categoriaId)
      estado.movs.push({
        id: estado.siguienteId(),
        fecha: hoyEnBar(),
        categoria_id: cat.id,
        categoria: cat.nombre,
        corto: cat.corto,
        tipo: cat.tipo,
        monto: r2(monto),
        descripcion,
        vendedor: cat.id === 1 ? persona : null,
        persona,
        revisar: false,
        nota: null,
        anulado: false,
      })
      datos = calcular(estado)
      return datos
    },
  }
}
