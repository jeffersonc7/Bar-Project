import { useEffect, useRef, type ReactNode } from 'react'
import { Clock, LogOut, Moon, Plus, SlidersHorizontal, Sun } from 'lucide-react'
import type { Tema } from '../lib/tema'

export interface SeccionNav {
  id: string
  texto: string
  /** Nombre corto para la píldora (cabe en el celular). */
  corto: string
}

/**
 * Píldora de secciones (control segmentado): la activa es una píldora rellena. Flota arriba al hacer
 * scroll; en el celular se desplaza hacia los lados y la activa se centra sola.
 */
export function NavSecciones({ secciones, seccion, alIrA, menosMovimiento }: { secciones: SeccionNav[]; seccion: string; alIrA: (id: string) => void; menosMovimiento: boolean }) {
  const contenedor = useRef<HTMLDivElement>(null)

  // Mantiene visible la píldora activa sin mover la página (solo el contenedor que se desplaza).
  useEffect(() => {
    const caja = contenedor.current
    const activa = caja?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!caja || !activa) return
    const izquierda = activa.offsetLeft - (caja.clientWidth - activa.offsetWidth) / 2
    caja.scrollTo({ left: Math.max(0, izquierda), behavior: menosMovimiento ? 'auto' : 'smooth' })
  }, [seccion, menosMovimiento])

  return (
    <nav aria-label="Secciones" className="sticky top-3 z-30 mt-4 flex justify-center">
      <div ref={contenedor} className="cristal-fuerte sin-barra relative flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
        {secciones.map((s) => {
          const activa = seccion === s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => alIrA(s.id)}
              aria-current={activa ? 'true' : undefined}
              title={s.texto}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                activa ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-suave-2 hover:text-ink'
              }`}
            >
              {s.corto}
            </button>
          )
        })}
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

const TONO_ESCRITORIO = {
  normal: 'text-ink-2 hover:bg-suave-2 hover:text-ink',
  primaria: 'bg-accion text-on-accion hover:brightness-95',
  alerta: 'bg-alerta-suave text-alerta hover:brightness-110',
}

/**
 * Dock de herramientas (no de secciones): Registrar, Filtros, tema y sesión. En escritorio es una
 * cápsula flotante a la izquierda que se abre al pasar o enfocar y muestra el nombre de cada botón;
 * en el celular pasa abajo y cada ícono lleva su texto (un ícono solo no dice qué hace).
 */
export function Dock(props: PropsDock) {
  const lista = acciones(props)
  return (
    <>
      <nav aria-label="Herramientas" className="group cristal-fuerte fixed top-1/2 left-4 z-40 flex w-14 -translate-y-1/2 flex-col gap-1 overflow-hidden rounded-[28px] p-2 transition-[width] duration-300 ease-bar focus-within:w-48 hover:w-48 max-lg:hidden">
        {lista.map((a) => (
          <button
            key={a.clave}
            type="button"
            onClick={a.alTocar}
            disabled={a.deshabilitada}
            className={`relative flex min-h-10 w-full items-center gap-3 rounded-full pr-3 pl-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${TONO_ESCRITORIO[a.tono ?? 'normal']}`}
          >
            {a.icono}
            <span className="whitespace-nowrap opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{a.texto}</span>
            {a.insignia ? (
              <>
                <span className="absolute top-0.5 left-6 flex size-4 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-paper" aria-hidden="true">
                  {a.insignia}
                </span>
                <span className="sr-only">({a.insignia} activos)</span>
              </>
            ) : null}
          </button>
        ))}
      </nav>

      <nav aria-label="Herramientas" className="cristal-fuerte fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around gap-1 rounded-[28px] p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden">
        {lista.map((a) => (
          <button
            key={a.clave}
            type="button"
            onClick={a.alTocar}
            disabled={a.deshabilitada}
            className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] px-1 text-[11px] leading-tight font-semibold transition-colors disabled:opacity-60 ${
              a.tono === 'primaria' ? 'bg-accion text-on-accion' : a.tono === 'alerta' ? 'bg-alerta-suave text-alerta' : 'text-ink-2 active:bg-suave-2'
            }`}
          >
            {a.icono}
            <span className="max-w-full truncate">{a.texto}</span>
            {a.insignia ? (
              <>
                <span className="absolute top-1 left-1/2 ml-1.5 flex size-4 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-paper" aria-hidden="true">
                  {a.insignia}
                </span>
                <span className="sr-only">({a.insignia} activos)</span>
              </>
            ) : null}
          </button>
        ))}
      </nav>
    </>
  )
}
