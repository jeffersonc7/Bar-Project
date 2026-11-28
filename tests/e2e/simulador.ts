// Simulador de Supabase para las pruebas E2E: responde como las RPC reales (mismos códigos de
// error y reglas principales), guarda los movimientos para que el panel cambie al registrar y
// anota cada llamada para revisarla en las pruebas. Nunca se toca la base real.
import type { Page, Route } from '@playwright/test'

export const SUPABASE = 'https://mhvzuhpcguaresgibjei.supabase.co'

export const CATEGORIAS = [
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

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
}

function responder(route: Route, cuerpo: unknown, status = 200) {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
  return route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
}

const r2 = (n: number) => Math.round(n * 100) / 100
export const hoyEnBar = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date())
export const haceDias = (n: number) => new Date(Date.parse(`${hoyEnBar()}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10)

export function movimientoDePrueba(id: number, fecha: string, categoriaId: number, monto: number, extra: Record<string, unknown> = {}) {
  const cat = CATEGORIAS.find((c) => c.id === categoriaId)!
  return {
    id,
    fecha,
    categoria_id: cat.id,
    categoria: cat.nombre,
    tipo: cat.tipo,
    monto,
    monto_firmado: cat.tipo === 'ingreso' ? monto : -monto,
    monto_caja: cat.tipo === 'ingreso' ? monto : -monto,
    descripcion: null as string | null,
    vendedor: null as string | null,
    registrado_por: 'Saidy',
    lote_id: null,
    fuente: 'formulario',
    revisar: false,
    nota_revision: null as string | null,
    anulado: false,
    motivo_anulacion: null as string | null,
    anulado_por: null as string | null,
    anulado_en: null as string | null,
    creado_en: `${fecha}T15:00:00Z`,
    ...extra,
  }
}

/** Datos iniciales: caja de $241.68 (299.99 + 66.68 − 45 − 80 + 0.01 del cuaderno), un gasto anulable, una venta y un dato del cuaderno por revisar. */
export function datosIniciales() {
  return [
    movimientoDePrueba(1, haceDias(20), 2, 299.99, { descripcion: 'Entrega Sra. Narcisa' }),
    movimientoDePrueba(2, haceDias(10), 1, 66.68, { vendedor: 'Anahí' }),
    movimientoDePrueba(3, haceDias(5), 5, 45, { descripcion: 'Factura 123' }),
    movimientoDePrueba(4, haceDias(3), 9, 80, { descripcion: 'Yaque' }),
    movimientoDePrueba(5, '2026-02-01', 2, 0.0, { fuente: 'cuaderno', registrado_por: 'Cuaderno (histórico)', revisar: true, nota_revision: 'Nombre poco legible' }),
  ].map((m) => (m.id === 5 ? { ...m, monto: 0.01, monto_firmado: 0.01, monto_caja: 0.01 } : m))
}

/** Un cierre de caja como lo devuelve panel_publico (con los campos de anulación de la actualización). */
export function cierreDePrueba(id: number, fecha: string, contado: number, esperado: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    fecha,
    contado,
    esperado,
    diferencia: r2(contado - esperado),
    nota: null as string | null,
    registrado_por: 'Saidy',
    id_cliente: `cierre-${id}`,
    anulado: false,
    motivo_anulacion: null as string | null,
    anulado_por: null as string | null,
    anulado_en: null as string | null,
    ...extra,
  }
}

export interface Llamada {
  fn: string
  cuerpo: Record<string, unknown>
}

export async function simularSupabase(
  page: Page,
  opciones: {
    clave?: string
    claveAdmin?: string
    movimientos?: ReturnType<typeof movimientoDePrueba>[]
    apiCaida?: boolean
    /** Milisegundos que tarda en responder anular_movimiento (para probar cerrar el diálogo a mitad). */
    retrasoAnularMs?: number
    /** Cierres de caja que ya existen al empezar. */
    cierres?: ReturnType<typeof cierreDePrueba>[]
    /** true: la base aún no tiene la actualización de cierres anulables (anular_cierre no existe: PGRST202). */
    sinAnularCierre?: boolean
    /** Milisegundos que tarda en responder panel_publico (red lenta). */
    retrasoPanelMs?: number
  } = {},
) {
  const estado = {
    clave: opciones.clave ?? '1234',
    claveAdmin: opciones.claveAdmin ?? 'admin-123',
    movimientos: opciones.movimientos ?? datosIniciales(),
    llamadas: [] as Llamada[],
    vistos: new Set<string>(),
    cierres: (opciones.cierres ?? []) as Record<string, unknown>[],
    /** true: las RPC con clave del bar responden "bloqueado" (demasiados intentos fallidos). */
    bloqueado: false,
  }
  const caja = () => r2(estado.movimientos.filter((m) => !m.anulado).reduce((s, m) => s + m.monto_caja, 0))
  const error = (codigo: string, mensaje: string, extra = {}) => ({ ok: false, codigo, mensaje, ...extra })

  // Cualquier llamada no simulada falla: así ninguna prueba toca el Supabase real.
  await page.route(`${SUPABASE}/**`, (route) => responder(route, { message: 'no simulado en la prueba' }, 500))
  await page.routeWebSocket(/supabase\.co/, () => {})

  await page.route(`${SUPABASE}/rest/v1/rpc/*`, async (route) => {
    if (route.request().method() === 'OPTIONS') return responder(route, null)
    if (opciones.apiCaida) {
      return responder(route, { code: 'PGRST002', details: null, hint: null, message: 'Could not query the database for the schema cache. Retrying.' }, 503)
    }
    const fn = new URL(route.request().url()).pathname.split('/').pop() ?? ''
    const cuerpo = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
    estado.llamadas.push({ fn, cuerpo })

    if (fn === 'obtener_categorias') return responder(route, CATEGORIAS)
    if (fn === 'anular_movimiento') {
      if (opciones.retrasoAnularMs) await new Promise((resolver) => setTimeout(resolver, opciones.retrasoAnularMs))
      if (cuerpo.p_clave_admin !== estado.claveAdmin) return responder(route, error('clave_invalida', 'Clave incorrecta.'))
      const m = estado.movimientos.find((x) => x.id === cuerpo.p_movimiento_id)!
      Object.assign(m, { anulado: true, motivo_anulacion: cuerpo.p_motivo, anulado_por: cuerpo.p_anulado_por, anulado_en: new Date().toISOString(), monto_caja: 0 })
      return responder(route, { ok: true, id: m.id, efectivo_en_caja: caja() })
    }
    if (fn === 'anular_cierre') {
      if (opciones.sinAnularCierre) {
        return responder(route, { code: 'PGRST202', details: null, hint: null, message: 'Could not find the function public.anular_cierre(p_anulado_por, p_cierre_id, p_clave_admin, p_motivo) in the schema cache' }, 404)
      }
      if (cuerpo.p_clave_admin !== estado.claveAdmin) return responder(route, error('clave_invalida', 'Clave incorrecta.'))
      const ci = estado.cierres.find((x) => x.id === cuerpo.p_cierre_id)
      if (!ci) return responder(route, error('cierre_no_existe', 'El cierre no existe.'))
      if (ci.anulado) return responder(route, error('ya_anulado', 'El cierre ya estaba anulado.'))
      Object.assign(ci, { anulado: true, motivo_anulacion: cuerpo.p_motivo, anulado_por: cuerpo.p_anulado_por, anulado_en: new Date().toISOString() })
      return responder(route, { ok: true, id: ci.id, fecha: ci.fecha })
    }
    if (fn === 'panel_publico') {
      if (opciones.retrasoPanelMs) await new Promise((resolver) => setTimeout(resolver, opciones.retrasoPanelMs))
      return responder(route, {
        ok: true,
        hoy: hoyEnBar(),
        caja: { efectivo_en_caja: caja(), fondo_caja: 150, para_transferir: Math.max(0, r2(caja() - 150)) },
        categorias: CATEGORIAS.map(({ id, nombre, tipo }) => ({ id, nombre, tipo })),
        movimientos: estado.movimientos,
        cierres: estado.cierres,
      })
    }

    if (estado.bloqueado) return responder(route, error('bloqueado', 'Demasiados intentos con clave incorrecta. Intenta más tarde.'))
    if (cuerpo.p_clave !== estado.clave) return responder(route, error('clave_invalida', 'Clave incorrecta.'))

    if (fn === 'resumen_caja') {
      const ultimos = estado.movimientos
        .filter((m) => m.fuente === 'formulario' && m.registrado_por !== 'Saidy')
        .slice(-5)
        .reverse()
        .map((m) => ({ ...m }))
      return responder(route, {
        ok: true,
        hoy: hoyEnBar(),
        efectivo_en_caja: caja(),
        fondo_caja: 150,
        para_transferir: Math.max(0, r2(caja() - 150)),
        ultimos,
        cierre_pendiente: null,
      })
    }

    if (fn === 'registrar_movimientos') {
      const movimientos = cuerpo.p_movimientos as Record<string, unknown>[]
      let insertados = 0
      for (const m of movimientos) {
        const id = String(m.id_cliente)
        if (estado.vistos.has(id)) continue
        const cat = CATEGORIAS.find((c) => c.id === m.categoria_id)!
        if (cat.tipo === 'transferencia' && Number(m.monto) > caja()) {
          return responder(route, error('transferencia_excede_caja', 'La transferencia supera el efectivo en caja.', { efectivo_en_caja: caja() }))
        }
        estado.vistos.add(id)
        estado.movimientos.push(
          movimientoDePrueba(estado.movimientos.length + 100, String(m.fecha), cat.id, Number(m.monto), {
            descripcion: (m.descripcion as string) ?? null,
            vendedor: (m.vendedor as string) ?? null,
            registrado_por: String(cuerpo.p_registrado_por),
            creado_en: new Date().toISOString(),
          }),
        )
        insertados += 1
      }
      return responder(route, { ok: true, lote_id: cuerpo.p_lote_id, insertados, duplicados: movimientos.length - insertados, efectivo_en_caja: caja() })
    }

    if (fn === 'registrar_cierre_caja') {
      const previo = estado.cierres.find((x) => x.id_cliente === cuerpo.p_id_cliente)
      if (previo) return responder(route, { ok: true, duplicado: true, fecha: previo.fecha, esperado: previo.esperado, diferencia: previo.diferencia, anulado: previo.anulado })
      // Un cierre ACTIVO por día (los anulados no cuentan).
      if (estado.cierres.some((x) => x.fecha === cuerpo.p_fecha && !x.anulado)) return responder(route, error('cierre_existente', 'Ese día ya tiene cierre de caja.'))
      const diferencia = r2(Number(cuerpo.p_contado) - caja())
      if (diferencia !== 0 && !cuerpo.p_nota) {
        return responder(route, error('nota_requerida', 'Hay diferencia: escribe una nota que la explique.', { esperado: caja(), diferencia }))
      }
      estado.cierres.push(
        cierreDePrueba(estado.cierres.length + 1, String(cuerpo.p_fecha), Number(cuerpo.p_contado), caja(), {
          diferencia,
          nota: (cuerpo.p_nota as string) ?? null,
          registrado_por: String(cuerpo.p_registrado_por),
          id_cliente: String(cuerpo.p_id_cliente),
        }),
      )
      return responder(route, { ok: true, duplicado: false, fecha: cuerpo.p_fecha, esperado: caja(), diferencia })
    }

    return responder(route, { message: `RPC ${fn} no simulada` }, 404)
  })

  return estado
}
