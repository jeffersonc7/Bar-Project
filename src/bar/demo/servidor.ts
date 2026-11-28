// Modo demo (solo para las propuestas de diseño): responde a las mismas RPC que Supabase, pero desde
// memoria y con datos de EJEMPLO generados aquí. Nunca sale a internet ni toca la base real.
// Clave del bar y de administración: 1234.
import { sumarDias } from '../dashboard/calculos'
import { PERSONAS } from '../lib/config'
import { hoyEnBar } from '../lib/formato'

export const CLAVE_DEMO = '1234'
const FONDO = 150

const CATEGORIAS = [
  [1, 'Venta bar', 'ingreso', false, true],
  [2, 'Entrega', 'ingreso', true, false],
  [3, 'Donación', 'ingreso', true, false],
  [4, 'Otro ingreso', 'ingreso', true, false],
  [5, 'Compras (factura)', 'gasto', false, false],
  [6, 'Refrigerio (pan, pasteles, colas)', 'gasto', false, false],
  [7, 'Eventos y celebraciones (agasajos)', 'gasto', false, false],
  [8, 'Materiales (palas, cuadernos, papeles, cartulinas, borradores)', 'gasto', false, false],
  [9, 'Pagos a personas', 'gasto', true, false],
  [10, 'Otro gasto', 'gasto', true, false],
  [11, 'Transferencia al banco', 'transferencia', false, false],
].map(([id, nombre, tipo, requiere_descripcion, requiere_vendedor]) => ({
  id: id as number,
  nombre: nombre as string,
  tipo: tipo as 'ingreso' | 'gasto' | 'transferencia',
  requiere_descripcion: requiere_descripcion as boolean,
  requiere_vendedor: requiere_vendedor as boolean,
}))

const r2 = (n: number) => Math.round(n * 100) / 100

/** Números al azar repetibles (siempre los mismos datos de ejemplo). */
function azar(semilla: number) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Fila = Record<string, unknown> & { id: number; fecha: string; monto: number; monto_caja: number; anulado: boolean; tipo: string; fuente: string; registrado_por: string }

function crearDatos() {
  const rnd = azar(20261128)
  const entre = (a: number, b: number) => r2(a + rnd() * (b - a))
  const elegir = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)] as T
  const hoy = hoyEnBar()
  const movimientos: Fila[] = []
  const cierres: Record<string, unknown>[] = []
  let id = 1
  let caja = 0

  const agregar = (fecha: string, categoriaId: number, monto: number, extra: Record<string, unknown> = {}) => {
    const cat = CATEGORIAS.find((c) => c.id === categoriaId)!
    const firmado = cat.tipo === 'ingreso' ? monto : -monto
    const anulado = Boolean(extra.anulado)
    movimientos.push({
      id: id++,
      fecha,
      categoria_id: cat.id,
      categoria: cat.nombre,
      tipo: cat.tipo,
      monto,
      monto_firmado: firmado,
      monto_caja: anulado ? 0 : firmado,
      descripcion: null,
      vendedor: null,
      registrado_por: elegir(PERSONAS),
      lote_id: null,
      fuente: 'formulario',
      revisar: false,
      nota_revision: null,
      anulado: false,
      motivo_anulacion: null,
      anulado_por: null,
      anulado_en: null,
      creado_en: `${fecha}T${String(14 + Math.floor(rnd() * 8)).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00Z`,
      ...extra,
    })
    if (!anulado) caja = r2(caja + firmado)
  }

  const DIAS = 200
  agregar(sumarDias(hoy, -DIAS), 4, 180, { descripcion: 'Saldo que venía del cuaderno', fuente: 'cuaderno', registrado_por: 'Cuaderno (histórico)' })
  agregar(sumarDias(hoy, -DIAS + 2), 2, 64.5, { descripcion: 'Entrega Sra. Narcisa', fuente: 'cuaderno', registrado_por: 'Cuaderno (histórico)', revisar: true, nota_revision: 'El monto está borroso en el cuaderno' })
  agregar(sumarDias(hoy, -DIAS + 5), 5, 38.4, { descripcion: 'Factura 0098', fuente: 'cuaderno', registrado_por: 'Cuaderno (histórico)', revisar: true, nota_revision: 'No se anotó a qué proveedor' })

  for (let i = DIAS - 1; i >= 0; i--) {
    const fecha = sumarDias(hoy, -i)
    const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay() // 0 = domingo (cerrado)
    if (dia === 0) continue
    const base = [0, 46, 58, 62, 70, 128, 152][dia]!
    const turnos = dia >= 5 ? 2 : 1
    for (let k = 0; k < turnos; k++) {
      const vendedor = elegir(PERSONAS)
      agregar(fecha, 1, entre((base / turnos) * 0.75, (base / turnos) * 1.3), { vendedor, registrado_por: vendedor })
    }
    if (i % 12 === 3) agregar(fecha, 2, entre(40, 110), { descripcion: elegir(['Sra. Narcisa', 'Comité de padres', 'Don Lucho']) })
    if (i === 47 || i === 9) agregar(fecha, 3, entre(20, 45), { descripcion: 'Donación del barrio' })
    if (dia === 1 || dia === 4) agregar(fecha, 5, entre(55, 135), { descripcion: `Factura ${String(100 + (DIAS - i)).padStart(4, '0')}` })
    if (dia === 3 || dia === 6) agregar(fecha, 6, entre(6, 18), { descripcion: elegir(['Pan y colas', 'Pasteles', 'Colas para la tarde']) })
    if (i % 30 === 11) agregar(fecha, 7, entre(40, 95), { descripcion: elegir(['Agasajo de cumpleaños', 'Día de la madre', 'Campeonato']) })
    if (i % 20 === 6) agregar(fecha, 8, entre(10, 34), { descripcion: elegir(['Cuadernos y cartulinas', 'Palas y borradores']) })
    if (fecha.endsWith('-15') || fecha.endsWith('-30')) agregar(fecha, 9, entre(80, 120), { descripcion: elegir(['Yaque', 'Ayudante de cocina']) })
    if (i % 26 === 13) agregar(fecha, 10, entre(5, 22), { descripcion: elegir(['Gas', 'Fundas', 'Hielo']) })
    if (i === 38) agregar(fecha, 5, 92.4, { descripcion: 'Factura 0141', anulado: true, motivo_anulacion: 'Se registró dos veces', anulado_por: 'Efrén', anulado_en: `${fecha}T22:10:00Z` })
    if (i === 15) agregar(fecha, 6, 14.5, { descripcion: 'Pan', anulado: true, motivo_anulacion: 'Era de otro día', anulado_por: 'Viviana', anulado_en: `${fecha}T21:40:00Z` })
    // Los sábados se lleva al banco lo que sobra del fondo.
    if (dia === 6 && caja > 420) agregar(fecha, 11, Math.floor((caja - 170) / 10) * 10, { descripcion: 'Depósito en la cuenta del bar' })
    // Cierres de caja de las últimas 3 semanas (casi todos cuadran; algunos con nota).
    if (i < 21) {
      const r = rnd()
      const diferencia = r < 0.8 ? 0 : r2((r < 0.9 ? -1 : 1) * entre(0.25, 4.5))
      cierres.push({
        id: cierres.length + 1,
        fecha,
        contado: r2(caja + diferencia),
        esperado: caja,
        diferencia,
        nota: diferencia === 0 ? null : diferencia < 0 ? 'Faltó cambio; se revisa mañana' : 'Sobró de una propina',
        registrado_por: elegir(PERSONAS),
      })
    }
  }
  // Que hoy haya algo para llevar al banco (así se ve la recomendación).
  if (caja < 260) agregar(hoy, 1, r2(300 - caja), { vendedor: 'Anahí', registrado_por: 'Anahí' })
  return { movimientos, cierres, caja: () => caja }
}

function responder(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** fetch que contesta como Supabase (solo las RPC que usa la app). */
export function crearFetchDemo(): typeof fetch {
  const datos = crearDatos()
  const estado = { movimientos: datos.movimientos, cierres: datos.cierres, vistos: new Set<string>() }
  const caja = () => r2(estado.movimientos.filter((m) => !m.anulado).reduce((s, m) => s + m.monto_caja, 0))
  const error = (codigo: string, mensaje: string, extra = {}) => ({ ok: false, codigo, mensaje, ...extra })

  return async (entrada, init) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url
    const fn = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(url)?.[1]
    if (!fn) return responder({ message: 'demo: sin servidor' }, 503)
    const cuerpo = (init?.body ? JSON.parse(String(init.body)) : {}) as Record<string, unknown>
    await esperar(140) // como una red rápida: se alcanzan a ver las cargas

    if (fn === 'obtener_categorias') return responder(CATEGORIAS)
    if (fn === 'panel_publico') {
      return responder({
        ok: true,
        hoy: hoyEnBar(),
        caja: { efectivo_en_caja: caja(), fondo_caja: FONDO, para_transferir: Math.max(0, r2(caja() - FONDO)) },
        categorias: CATEGORIAS.map(({ id, nombre, tipo }) => ({ id, nombre, tipo })),
        movimientos: estado.movimientos,
        cierres: estado.cierres,
      })
    }
    if (fn === 'anular_movimiento') {
      if (cuerpo.p_clave_admin !== CLAVE_DEMO) return responder(error('clave_invalida', 'Clave incorrecta.'))
      const m = estado.movimientos.find((x) => x.id === cuerpo.p_movimiento_id)
      if (!m) return responder(error('no_existe', 'Ese movimiento no existe.'))
      Object.assign(m, { anulado: true, motivo_anulacion: cuerpo.p_motivo, anulado_por: cuerpo.p_anulado_por, anulado_en: new Date().toISOString(), monto_caja: 0 })
      return responder({ ok: true, id: m.id, efectivo_en_caja: caja() })
    }

    if (cuerpo.p_clave !== CLAVE_DEMO) return responder(error('clave_invalida', 'Clave incorrecta.'))

    if (fn === 'resumen_caja') {
      const ultimos = estado.movimientos.filter((m) => m.fuente === 'formulario' && !m.anulado).slice(-5).reverse()
      return responder({ ok: true, hoy: hoyEnBar(), efectivo_en_caja: caja(), fondo_caja: FONDO, para_transferir: Math.max(0, r2(caja() - FONDO)), ultimos, cierre_pendiente: null })
    }
    if (fn === 'registrar_movimientos') {
      const lista = cuerpo.p_movimientos as Record<string, unknown>[]
      let insertados = 0
      for (const m of lista) {
        const id = String(m.id_cliente)
        if (estado.vistos.has(id)) continue
        const cat = CATEGORIAS.find((c) => c.id === m.categoria_id)
        if (!cat) return responder(error('categoria_invalida', 'Esa categoría no existe.'))
        const monto = Number(m.monto)
        if (cat.tipo === 'transferencia' && monto > caja()) {
          return responder(error('transferencia_excede_caja', 'La transferencia supera el efectivo en caja.', { efectivo_en_caja: caja() }))
        }
        estado.vistos.add(id)
        const firmado = cat.tipo === 'ingreso' ? monto : -monto
        estado.movimientos.push({
          id: estado.movimientos.length + 1000,
          fecha: String(m.fecha),
          categoria_id: cat.id,
          categoria: cat.nombre,
          tipo: cat.tipo,
          monto,
          monto_firmado: firmado,
          monto_caja: firmado,
          descripcion: (m.descripcion as string) ?? null,
          vendedor: (m.vendedor as string) ?? null,
          registrado_por: String(cuerpo.p_registrado_por),
          lote_id: cuerpo.p_lote_id ?? null,
          fuente: 'formulario',
          revisar: false,
          nota_revision: null,
          anulado: false,
          motivo_anulacion: null,
          anulado_por: null,
          anulado_en: null,
          creado_en: new Date().toISOString(),
        })
        insertados += 1
      }
      return responder({ ok: true, lote_id: cuerpo.p_lote_id, insertados, duplicados: lista.length - insertados, efectivo_en_caja: caja() })
    }
    if (fn === 'registrar_cierre_caja') {
      const diferencia = r2(Number(cuerpo.p_contado) - caja())
      if (diferencia !== 0 && !cuerpo.p_nota) {
        return responder(error('nota_requerida', 'Hay diferencia: escribe una nota que la explique.', { esperado: caja(), diferencia }))
      }
      if (estado.cierres.some((c) => c.fecha === cuerpo.p_fecha)) return responder({ ok: true, duplicado: true, fecha: cuerpo.p_fecha, esperado: caja(), diferencia })
      estado.cierres.push({ id: estado.cierres.length + 1, fecha: cuerpo.p_fecha, contado: cuerpo.p_contado, esperado: caja(), diferencia, nota: cuerpo.p_nota ?? null, registrado_por: cuerpo.p_registrado_por })
      return responder({ ok: true, duplicado: false, fecha: cuerpo.p_fecha, esperado: caja(), diferencia })
    }
    return responder({ message: `demo: ${fn} no está en la demo` }, 404)
  }
}
