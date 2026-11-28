import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLiveQuery } from 'dexie-react-hooks'
import { LLAVES, guardar, leerGuardado } from '../lib/almacen'
import { useEnLinea } from '../lib/hooks'
import { nuevoId } from '../lib/ids'
import { conLimite } from '../lib/tiempo'
import { claveRechazada, esProblemaDeClave, mensajeDeClave, obtenerCategorias, obtenerResumen, type Categoria, type Resumen } from '../lib/rpc'
import { baseLocal, type Envio } from '../offline/baseLocal'
import { pedirAlmacenamientoPersistente } from '../offline/almacenamiento'
import { sincronizar } from '../offline/sincronizar'
import { estimarCaja, paraDepositar } from './caja'
import type { Borrador, ResultadoGuardado, Sesion } from './tipos'

const CADA_MINUTO = 60_000
/** Cuánto espera el formulario a que termine el envío antes de decir "guardado en el celular". */
const ESPERA_ENVIO_MS = 20_000

const MENSAJE_BLOQUEADO = 'La clave está bloqueada un rato por intentos fallidos; lo que registres se guarda y se envía después.'

interface ProblemaClave {
  codigo: string
  mensaje: string
}

/** Solo una clave incorrecta significa "entra de nuevo"; el bloqueo temporal y la clave sin configurar conservan sesión y cola. */
const cierraSesion = (p: ProblemaClave | null) => p !== null && claveRechazada(p.codigo)

function problemaDe(codigo: string, mensaje: string | undefined): ProblemaClave {
  if (codigo === 'bloqueado') return { codigo, mensaje: MENSAJE_BLOQUEADO }
  return { codigo, mensaje: mensajeDeClave({ ok: false, codigo, mensaje: mensaje ?? 'La clave del bar no es válida.' }) }
}

/** Estado de la caja para registrar: datos del servidor + cola del celular. Sin sesión no envía nada. */
export function useCaja(sesion: Sesion | null) {
  const enLinea = useEnLinea()
  const cliente = useQueryClient()
  const clave = sesion?.clave ?? null
  const [categorias, setCategorias] = useState<Categoria[]>(() => leerGuardado<Categoria[]>(LLAVES.categorias) ?? [])
  const [resumen, setResumen] = useState<Resumen | null>(() => leerGuardado<Resumen>(LLAVES.resumen))
  const [sincronizando, setSincronizando] = useState(false)
  const [problema, setProblema] = useState<ProblemaClave | null>(null)
  // Si IndexedDB falla (modo privado, disco lleno), el panel público debe seguir: sin cola, pero sin pantalla en blanco.
  const envios = useLiveQuery(() => baseLocal.envios.orderBy('creado_en').toArray().catch(() => [] as Envio[]), [], [] as Envio[])

  const refrescar = useCallback(async () => {
    if (!clave || !navigator.onLine) return
    try {
      const [r, cats] = await Promise.all([obtenerResumen(clave), obtenerCategorias()])
      setCategorias(cats)
      guardar(LLAVES.categorias, cats)
      if (r.ok) {
        setResumen(r)
        guardar(LLAVES.resumen, r)
        setProblema(null)
      } else if (esProblemaDeClave(r.codigo)) {
        setProblema(problemaDe(r.codigo, r.mensaje))
      }
    } catch {
      // Sin conexión con el servidor: se sigue con lo guardado en el celular.
    }
  }, [clave])

  /** Envía la cola. Devuelve cuántos envíos llegaron al servidor (y entonces refresca el panel). */
  const enviarPendientes = useCallback(async (): Promise<number> => {
    if (!clave || !navigator.onLine) return 0
    setSincronizando(true)
    let enviados = 0
    try {
      const r = await sincronizar(clave)
      enviados = r.enviados
      if (r.detenido === 'clave' || r.detenido === 'bloqueado') setProblema(problemaDe(r.codigo ?? 'clave_invalida', r.mensaje))
    } catch {
      // Error inesperado de IndexedDB: se reintenta en el próximo ciclo.
    } finally {
      setSincronizando(false)
    }
    // También cuando la sincronización fue automática (al volver el internet): el panel debe verlo.
    if (enviados > 0) void cliente.invalidateQueries({ queryKey: ['panel'] })
    await refrescar()
    return enviados
  }, [clave, refrescar, cliente])

  // Al abrir y cada vez que vuelve el internet.
  useEffect(() => {
    if (enLinea) void enviarPendientes()
  }, [enLinea, enviarPendientes])

  // Reintento periódico, SOLO si hay algo por enviar. Cada consulta lleva la clave del bar: hacerla cada
  // minuto desde todos los celulares abiertos gastaba el límite de intentos y llenaba el registro del servidor.
  // Lo que registran los demás se ve por el panel público (sin clave); el resumen se refresca al abrir el cajón.
  const hayPendientes = envios.some((e) => e.estado === 'pendiente')
  useEffect(() => {
    if (!hayPendientes) return
    const t = window.setInterval(() => {
      if (navigator.onLine) void enviarPendientes()
    }, CADA_MINUTO)
    return () => window.clearInterval(t)
  }, [hayPendientes, enviarPendientes])

  const guardarBorrador = useCallback(
    async (b: Borrador): Promise<ResultadoGuardado> => {
      if (!sesion) return { estado: 'error', mensaje: 'Entra con tu nombre y la clave del bar para registrar.' }
      const base = {
        id: nuevoId(),
        registrado_por: sesion.nombre,
        creado_en: new Date().toISOString(),
        estado: 'pendiente' as const,
      }
      const envio: Envio =
        b.clase === 'movimientos'
          ? { ...base, clase: 'movimientos', movimientos: b.movimientos }
          : { ...base, clase: 'cierre', cierre: b.cierre }

      await baseLocal.envios.add(envio)
      void pedirAlmacenamientoPersistente() // lo encolado solo existe en este equipo: que no lo borren
      if (!navigator.onLine) return { estado: 'pendiente' }

      // Con wifi "sin salida" el envío puede colgarse: pasado el tiempo se dice "guardado en el celular"
      // (el reintento es seguro: el servidor no duplica gracias a id_cliente).
      const termino = async () => (await conLimite(enviarPendientes().then(() => true), ESPERA_ENVIO_MS, false)) === true
      if (!(await termino())) return { estado: 'pendiente' }
      let despues = await baseLocal.envios.get(envio.id)
      // Si justo había otra sincronización en curso, este envío pudo quedar para la siguiente.
      if (despues?.estado === 'pendiente' && navigator.onLine) {
        if (!(await termino())) return { estado: 'pendiente' }
        despues = await baseLocal.envios.get(envio.id)
      }
      if (!despues) return { estado: 'enviado' }
      if (despues.estado === 'error') return { estado: 'error', mensaje: despues.error ?? 'El servidor no aceptó el registro.' }
      return { estado: 'pendiente' }
    },
    [sesion, enviarPendientes],
  )

  const descartar = useCallback(async (id: string) => {
    await baseLocal.envios.delete(id)
  }, [])

  const efectivo = estimarCaja(resumen?.efectivo_en_caja ?? null, envios)
  const fondo = resumen?.fondo_caja ?? null

  return {
    enLinea,
    categorias,
    resumen,
    envios,
    pendientes: envios.filter((e) => e.estado === 'pendiente'),
    conError: envios.filter((e) => e.estado === 'error'),
    efectivo,
    fondo,
    paraDepositar: paraDepositar(efectivo, fondo),
    sincronizando,
    problemaClave: problema?.mensaje ?? null,
    /** La clave ya no sirve (incorrecta o sin configurar): hay que entrar de nuevo. No incluye el bloqueo temporal. */
    sesionInvalida: cierraSesion(problema),
    bloqueada: problema?.codigo === 'bloqueado',
    enviarPendientes,
    refrescar,
    guardar: guardarBorrador,
    descartar,
  }
}

export type EstadoCaja = ReturnType<typeof useCaja>
