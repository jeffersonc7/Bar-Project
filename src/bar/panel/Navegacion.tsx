import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Clock, LogOut, Moon, Plus, SlidersHorizontal, Sun } from 'lucide-react'
import type { Tema } from '../lib/tema'

export interface SeccionNav {
  id: string
  texto: string
  /** Nombre corto para la tecla (cabe en el celular). */
  corto: string
}

/** Desvanecido en los bordes de una fila que se desplaza: avisa que hay más opciones a ese lado. */
function mascaraDesvanecido(izquierda: boolean, derecha: boolean): string | undefined {
  if (!izquierda && !derecha) return undefined
  const ini = izquierda ? 'transparent 0, #000 4rem' : '#000 0'
  const fin = derecha ? '#000 calc(100% - 4rem), transparent 100%' : '#000 100%'
  return `linear-gradient(to right, ${ini}, ${fin})`
}

/**
 * Tira de teclas de las secciones: la activa queda "hundida" (rellena). Flota arriba al hacer scroll; en
 * el celular se desplaza hacia los lados, la activa se centra sola y un desvanecido avisa que hay más.
 */
export function NavSecciones({ secciones, seccion, alIrA, menosMovimiento }: { secciones: SeccionNav[]; seccion: string; alIrA: (id: string) => void; menosMovimiento: boolean }) {
  const contenedor = useRef<HTMLDivElement>(null)
  const [mas, setMas] = useState({ izquierda: false, derecha: false })

  const medir = useCallback(() => {
    const caja = contenedor.current
    if (!caja) return
    const izquierda = caja.scrollLeft > 2
    const derecha = caja.scrollLeft + caja.clientWidth < caja.scrollWidth - 2
    setMas((m) => (m.izquierda === izquierda && m.derecha === derecha ? m : { izquierda, derecha }))
  }, [])

  // Se vuelve a medir al cambiar el tamaño y cuando terminan de cargar las fuentes (cambian el ancho de las teclas).
  useEffect(() => {
    const caja = contenedor.current
    medir()
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    if (caja) observador?.observe(caja)
    void document.fonts?.ready.then(medir)
    return () => observador?.disconnect()
  }, [medir])

  // Mantiene visible la tecla activa sin mover la página (solo el contenedor que se desplaza).
  useEffect(() => {
    const caja = contenedor.current
    const activa = caja?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!caja || !activa) return
    const izquierda = activa.offsetLeft - (caja.clientWidth - activa.offsetWidth) / 2
    caja.scrollTo({ left: Math.max(0, izquierda), behavior: menosMovimiento ? 'auto' : 'smooth' })
  }, [seccion, menosMovimiento])

  const mascara = mascaraDesvanecido(mas.izquierda, mas.derecha)

  return (
    <nav aria-label="Secciones" className="sticky top-3 z-30 mt-4 flex justify-center">
      <div className="barra max-w-full overflow-hidden rounded-xl">
        <div
          ref={contenedor}
          onScroll={medir}
          className="sin-barra relative flex gap-1 overflow-x-auto p-1"
          style={mascara ? { WebkitMaskImage: mascara, maskImage: mascara } : undefined}
        >
          {secciones.map((s) => {
            const activa = seccion === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => alIrA(s.id)}
                aria-current={activa ? 'true' : undefined}
                title={s.texto}
                className={`min-h-10 shrink-0 rounded-lg px-3.5 font-mono text-[13px] font-bold tracking-wider whitespace-nowrap uppercase transition-colors ${
                  activa ? 'bg-accion text-on-accion shadow-[inset_0_2px_0_rgba(0,0,0,0.25)]' : 'text-ink-2 hover:bg-suave-2 hover:text-ink'
                }`}
              >
                {s.corto}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

interface PropsDock {
  filtrosActivos: number
  alAbrirFiltros: () => void
  alRegistrar: () => void
  /** Registros guardados en este equipo que faltan por enviar (solo con sesión). */
  pendientes: number
  sincronizando: boolean
  alEnviar: () => void
  conSesion: boolean
  alSalir: () => void
  tema: Tema
  alCambiarTema: () => void
}

interface Accion {
  clave: string
  texto: string
  icono: ReactNode
  alTocar: () => void
  /** Número sobre el ícono (filtros activos). */
  insignia?: number
  tono?: 'normal' | 'primaria' | 'alerta'
  deshabilitada?: boolean
}

function acciones(p: PropsDock): Accion[] {
  const lista: Accion[] = [
    { clave: 'registrar', texto: 'Registrar', icono: <Plus className="size-5 shrink-0" aria-hidden="true" />, alTocar: p.alRegistrar, tono: 'primaria' },
    { clave: 'filtros', texto: 'Filtros', icono: <SlidersHorizontal className="size-5 shrink-0" aria-hidden="true" />, alTocar: p.alAbrirFiltros, insignia: p.filtrosActivos },
  ]
  if (p.conSesion && p.pendientes > 0) {
    lista.push({
      clave: 'enviar',
      texto: p.sincronizando ? 'Enviando…' : `${p.pendientes} por enviar`,
      icono: <Clock className="size-5 shrink-0" aria-hidden="true" />,
      alTocar: p.alEnviar,
      tono: 'alerta',
      deshabilitada: p.sincronizando,
    })
  }
  lista.push({
    clave: 'tema',
    texto: p.tema === 'oscuro' ? 'Tema claro' : 'Tema oscuro',
    icono: p.tema === 'oscuro' ? <Sun className="size-5 shrink-0" aria-hidden="true" /> : <Moon className="size-5 shrink-0" aria-hidden="true" />,
    alTocar: p.alCambiarTema,
  })
  if (p.conSesion) lista.push({ clave: 'salir', texto: 'Cerrar sesión', icono: <LogOut className="size-5 shrink-0" aria-hidden="true" />, alTocar: p.alSalir })
  return lista
}

const TONO = {
  normal: 'text-ink-2 hover:bg-suave-2 hover:text-ink',
  primaria: 'bg-accion text-on-accion shadow-[inset_0_-3px_0_rgba(0,0,0,0.25)] hover:brightness-110 active:translate-y-px active:shadow-none',
  alerta: 'bg-alerta-suave text-alerta hover:brightness-110',
}

function Insignia({ n, clase }: { n: number; clase: string }) {
  return (
    <>
      <span className={`absolute flex size-4 items-center justify-center rounded-full bg-salida font-mono text-[10px] font-bold text-on-salida ${clase}`} aria-hidden="true">
        {n}
      </span>
      <span className="sr-only">({n} activos)</span>
    </>
  )
}

/**
 * Teclado de la caja (no de secciones): Registrar, Filtros, tema y sesión. En escritorio es una columna
 * flotante a la izquierda que se abre al pasar o enfocar y muestra el nombre de cada tecla; en el celular
 * va abajo y cada tecla lleva su texto (un ícono solo no dice qué hace).
 */
export function Dock(props: PropsDock) {
  const lista = acciones(props)
  return (
    <>
      <nav aria-label="Herramientas" className="group barra fixed top-1/2 left-4 z-40 flex w-14 -translate-y-1/2 flex-col gap-1 overflow-hidden rounded-2xl p-2 transition-[width] duration-200 ease-bar focus-within:w-48 hover:w-48 max-lg:hidden">
        {lista.map((a) => (
          <button
            key={a.clave}
            type="button"
            onClick={a.alTocar}
            disabled={a.deshabilitada}
            className={`relative flex min-h-10 w-full items-center gap-3 rounded-lg pr-3 pl-2.5 text-sm font-bold transition-colors disabled:opacity-60 ${TONO[a.tono ?? 'normal']}`}
          >
            {a.icono}
            <span className="whitespace-nowrap opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{a.texto}</span>
            {a.insignia ? <Insignia n={a.insignia} clase="top-0.5 left-6" /> : null}
          </button>
        ))}
      </nav>

      <nav aria-label="Herramientas" className="barra fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around gap-1 rounded-2xl p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden">
        {lista.map((a) => (
          <button
            key={a.clave}
            type="button"
            onClick={a.alTocar}
            disabled={a.deshabilitada}
            className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[12px] leading-tight font-bold transition-colors disabled:opacity-60 ${
              a.tono === 'primaria' ? TONO.primaria : a.tono === 'alerta' ? TONO.alerta : 'text-ink-2 active:bg-suave-2'
            }`}
          >
            {a.icono}
            <span className="max-w-full truncate">{a.texto}</span>
            {a.insignia ? <Insignia n={a.insignia} clase="top-1 left-1/2 ml-1.5" /> : null}
          </button>
        ))}
      </nav>
    </>
  )
}
