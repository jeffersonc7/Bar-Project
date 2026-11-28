// Llamadas a las RPC de Supabase. El formulario nunca escribe directo en las tablas.
import type { Caja, CategoriaBasica, Cierre, Movimiento } from '../dashboard/calculos'
import type { Json } from './database.types'
import { supabase } from './supabase'

export type TipoCategoria = 'ingreso' | 'gasto' | 'transferencia'

export interface Categoria {
  id: number
  nombre: string
  tipo: TipoCategoria
  requiere_descripcion: boolean
  requiere_vendedor: boolean
}

export interface RespuestaError {
  ok: false
  codigo: string
  mensaje: string
  esperado?: number
  diferencia?: number
  efectivo_en_caja?: number
}

export interface UltimoRegistro {
  id: number
  fecha: string
  categoria: string
  tipo: TipoCategoria
  monto: number
  descripcion: string | null
  vendedor: string | null
  registrado_por: string
  creado_en: string
}

export interface Resumen {
  ok: true
  hoy: string
  efectivo_en_caja: number
  fondo_caja: number
  para_transferir: number
  ultimos: UltimoRegistro[]
  cierre_pendiente: string | null
}

export interface RegistroOk {
  ok: true
  lote_id: string
  insertados: number
  duplicados: number
  efectivo_en_caja: number
}

export interface CierreOk {
  ok: true
  duplicado: boolean
  fecha: string
  esperado: number
  diferencia: number
}

export interface AnulacionOk {
  ok: true
  id: number
  efectivo_en_caja: number
}

export interface AnulacionCierreOk {
  ok: true
  id: number
  fecha: string
}

/** Lo que viaja al servidor por cada movimiento (registrar_movimientos.p_movimientos). */
export interface MovimientoEnvio {
  id_cliente: string
  fecha: string
  categoria_id: number
  monto: number
  descripcion: string | null
  vendedor: string | null
}

/** Sin internet o servidor caído: el envío se reintenta más tarde. */
export class ErrorDeConexion extends Error {}

export const MENSAJE_FALTA_ACTUALIZACION = 'Falta aplicar la actualización de la base de datos; avisa a quien administra.'

/** PostgREST no encuentra la función (PGRST202 / 404): la app es más nueva que la base. */
export function esFuncionAusente(mensaje: string): boolean {
  return /PGRST202|could not find the function/i.test(mensaje)
}

/** Mensaje para quien registra, según el código de error del servidor (los nuevos incluidos). */
export function mensajeDeError(r: RespuestaError): string {
  switch (r.codigo) {
    case 'fecha_antigua':
      return 'La fecha es demasiado antigua: revisa el año.'
    case 'lote_invalido':
      return 'Ese envío ya existía y no se le pueden agregar filas. Vuelve a registrarlo como uno nuevo.'
    case 'cierre_no_existe':
      return 'Ese cierre ya no existe. Actualiza el panel.'
    case 'cierre_existente':
      return 'Ese día ya tiene cierre de caja. Si hay que corregirlo, anula el anterior desde el panel y registra el nuevo.'
    case 'ya_anulado':
      return 'Ya estaba anulado. Actualiza el panel.'
    default:
      return r.mensaje
  }
}

/** Traduce errores técnicos del servidor a un mensaje que diga qué hacer. */
export function explicarErrorServidor(mensaje: string): string {
  // PGRST202 = la función no existe en el servidor (la base aún no tiene la actualización). Va antes que
  // "schema cache": su texto también lo menciona.
  if (esFuncionAusente(mensaje)) return MENSAJE_FALTA_ACTUALIZACION
  if (/schema cache|PGRST002/i.test(mensaje)) {
    return 'El servidor de datos no está activo: en Supabase falta activar la Data API (ver docs/puesta-en-marcha.md, paso 1).'
  }
  if (/failed to fetch|network|load failed|tiempo de espera|abort/i.test(mensaje)) {
    return 'No se pudo conectar con el servidor. Revisa el internet e intenta de nuevo.'
  }
  return `El servidor respondió con un error: ${mensaje}`
}

const CODIGOS_DE_CLAVE = new Set(['clave_invalida', 'clave_no_configurada', 'bloqueado'])

export function esProblemaDeClave(codigo: string): boolean {
  return CODIGOS_DE_CLAVE.has(codigo)
}

/** Solo una clave incorrecta cierra la sesión; el bloqueo temporal o la clave sin configurar conservan sesión y cola. */
export const claveRechazada = (codigo: string): boolean => codigo === 'clave_invalida'

export function mensajeDeClave(respuesta: RespuestaError): string {
  switch (respuesta.codigo) {
    case 'clave_invalida':
      return 'Clave incorrecta. Después de 5 intentos fallidos se bloquea al menos 15 minutos.'
    case 'bloqueado':
      return 'Hubo demasiados intentos con clave incorrecta. La clave está bloqueada un tiempo (15 minutos o más si se repite); intenta más tarde.'
    case 'clave_no_configurada':
      return 'La clave todavía no está configurada. Pide al administrador que la configure.'
    default:
      return respuesta.mensaje
  }
}

function respuesta<T>(data: unknown, error: { message: string } | null): T | RespuestaError {
  if (error) throw new ErrorDeConexion(error.message)
  if (data === null || typeof data !== 'object') throw new ErrorDeConexion('El servidor respondió vacío.')
  return data as T | RespuestaError
}

export interface Panel {
  ok: true
  hoy: string
  caja: Caja
  categorias: CategoriaBasica[]
  movimientos: Movimiento[]
  cierres: Cierre[]
}

/** ¿Tiene el panel la forma que usa la pantalla? (la copia guardada en el equipo puede venir de otra versión). */
export function esPanel(x: unknown): x is Panel {
  if (!x || typeof x !== 'object') return false
  const p = x as Record<string, unknown>
  const caja = p.caja as Record<string, unknown> | null | undefined
  return (
    p.ok === true &&
    typeof p.hoy === 'string' &&
    Boolean(caja) &&
    typeof caja === 'object' &&
    Number.isFinite(caja?.efectivo_en_caja) &&
    Number.isFinite(caja?.fondo_caja) &&
    Array.isArray(p.categorias) &&
    Array.isArray(p.movimientos) &&
    Array.isArray(p.cierres)
  )
}

/** Todo lo que necesita el dashboard. Público (sin clave): decisión del usuario, ver panel_publico. */
export async function obtenerPanel(): Promise<Panel> {
  const { data, error } = await supabase.rpc('panel_publico')
  if (error) throw new ErrorDeConexion(error.message)
  const r = data as unknown as Panel | null
  if (!r || typeof r !== 'object' || r.ok !== true || !r.caja || typeof r.caja !== 'object') {
    throw new ErrorDeConexion('El servidor respondió con datos inesperados.')
  }
  const panel: Panel = {
    ...r,
    caja: {
      efectivo_en_caja: Number(r.caja.efectivo_en_caja),
      fondo_caja: Number(r.caja.fondo_caja),
      para_transferir: Number(r.caja.para_transferir),
    },
    categorias: r.categorias ?? [],
    movimientos: (r.movimientos ?? []).map((m) => ({ ...m, monto: Number(m.monto) })),
    cierres: (r.cierres ?? []).map((c) => ({
      ...c,
      contado: Number(c.contado),
      esperado: Number(c.esperado),
      diferencia: Number(c.diferencia ?? Number(c.contado) - Number(c.esperado)),
    })),
  }
  if (!esPanel(panel)) throw new ErrorDeConexion('El servidor respondió con datos inesperados.')
  return panel
}

export async function obtenerCategorias(): Promise<Categoria[]> {
  const { data, error } = await supabase.rpc('obtener_categorias')
  if (error) throw new ErrorDeConexion(error.message)
  return Array.isArray(data) ? (data as unknown as Categoria[]) : []
}

export async function obtenerResumen(clave: string): Promise<Resumen | RespuestaError> {
  const { data, error } = await supabase.rpc('resumen_caja', { p_clave: clave })
  const r = respuesta<Resumen>(data, error)
  if (!r.ok) return r
  return {
    ...r,
    efectivo_en_caja: Number(r.efectivo_en_caja),
    fondo_caja: Number(r.fondo_caja),
    para_transferir: Number(r.para_transferir),
    ultimos: (r.ultimos ?? []).map((u) => ({ ...u, monto: Number(u.monto) })),
  }
}

export async function enviarMovimientos(
  clave: string,
  registradoPor: string,
  movimientos: MovimientoEnvio[],
  loteId: string,
): Promise<RegistroOk | RespuestaError> {
  const { data, error } = await supabase.rpc('registrar_movimientos', {
    p_clave: clave,
    p_registrado_por: registradoPor,
    p_movimientos: movimientos as unknown as Json,
    p_lote_id: loteId,
  })
  return respuesta<RegistroOk>(data, error)
}

export async function enviarCierre(
  clave: string,
  registradoPor: string,
  cierre: { fecha: string; contado: number; nota: string | null },
  idCliente: string,
): Promise<CierreOk | RespuestaError> {
  const { data, error } = await supabase.rpc('registrar_cierre_caja', {
    p_clave: clave,
    p_registrado_por: registradoPor,
    p_fecha: cierre.fecha,
    p_contado: cierre.contado,
    p_nota: cierre.nota ?? undefined,
    p_id_cliente: idCliente,
  })
  return respuesta<CierreOk>(data, error)
}

export async function anularMovimiento(
  claveAdmin: string,
  movimientoId: number,
  motivo: string,
  anuladoPor: string,
): Promise<AnulacionOk | RespuestaError> {
  const { data, error } = await supabase.rpc('anular_movimiento', {
    p_clave_admin: claveAdmin,
    p_movimiento_id: movimientoId,
    p_motivo: motivo,
    p_anulado_por: anuladoPor,
  })
  return respuesta<AnulacionOk>(data, error)
}

export async function anularCierre(
  claveAdmin: string,
  cierreId: number,
  motivo: string,
  anuladoPor: string,
): Promise<AnulacionCierreOk | RespuestaError> {
  const { data, error } = await supabase.rpc('anular_cierre', {
    p_clave_admin: claveAdmin,
    p_cierre_id: cierreId,
    p_motivo: motivo,
    p_anulado_por: anuladoPor,
  })
  // Antes de aplicar la migración la función no existe: se dice qué hacer en vez de "no se pudo conectar".
  if (error && esFuncionAusente(`${error.code ?? ''} ${error.message}`)) {
    return { ok: false, codigo: 'falta_actualizacion', mensaje: MENSAJE_FALTA_ACTUALIZACION }
  }
  return respuesta<AnulacionCierreOk>(data, error)
}
