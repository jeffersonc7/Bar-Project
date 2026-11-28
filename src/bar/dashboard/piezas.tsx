import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useMenosMovimiento } from '../lib/hooks'

/**
 * Valor que "cuenta" hasta el número real (desde 0 al aparecer, o desde el valor anterior si cambia).
 * Sin animación si la persona pidió menos movimiento, y en el servidor/pruebas muestra el valor final.
 */
export function useCuenta(valor: number, duracion = 900): number {
  const menos = useMenosMovimiento()
  const enNavegador = typeof window !== 'undefined'
  const [mostrado, setMostrado] = useState(() => (enNavegador && !menos ? 0 : valor))
  const ultimo = useRef(enNavegador && !menos ? 0 : valor)

  useEffect(() => {
    if (menos) {
      ultimo.current = valor
      setMostrado(valor)
      return
    }
    const desde = ultimo.current
    const inicio = performance.now()
    let marco = 0
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracion)
      const v = desde + (valor - desde) * (1 - (1 - p) ** 3)
      ultimo.current = v
      setMostrado(v)
      if (p < 1) marco = requestAnimationFrame(paso)
    }
    marco = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(marco)
  }, [valor, duracion, menos])

  return mostrado
}

/** Cifra animada. Los lectores de pantalla leen solo el valor final (la animación es decorativa). */
export function Cifra({ valor, formato, className = '' }: { valor: number; formato: (n: number) => string; className?: string }) {
  const v = useCuenta(valor)
  return (
    <span className={`relative ${className}`}>
      <span aria-hidden="true">{formato(Math.round(v * 100) / 100)}</span>
      <span className="sr-only">{formato(valor)}</span>
    </span>
  )
}

/** Minigráfico de tendencia (línea + área tenue), sin ejes: acompaña a una cifra. */
export function Sparkline({ valores, color, className = 'h-9 w-full' }: { valores: number[]; color: string; className?: string }) {
  const id = `sp-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  if (valores.length < 2) return null
  const ancho = 100
  const alto = 32
  const max = Math.max(...valores)
  const min = Math.min(...valores, 0)
  const x = (i: number) => (i / (valores.length - 1)) * ancho
  const y = (v: number) => alto - 3 - ((v - min) / (max - min || 1)) * (alto - 6)
  const linea = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.32} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${linea} L${ancho},${alto} L0,${alto} Z`} fill={`url(#${id})`} />
      <path d={linea} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** Dona de reparto: cada tramo es la parte de un total; en el centro, la cifra que se reparte. */
export function Dona({ partes, centro }: { partes: { clave: string | number; valor: number; color: string }[]; centro: ReactNode }) {
  const radio = 40
  const circ = 2 * Math.PI * radio
  const total = partes.reduce((s, p) => s + p.valor, 0)
  const hueco = partes.length > 1 ? 1.6 : 0
  let acumulado = 0
  return (
    <div className="relative mx-auto aspect-square w-44 max-w-full">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radio} fill="none" stroke="var(--suave-2)" strokeWidth="11" />
        {total > 0 &&
          partes.map((p) => {
            const largo = Math.max(0.6, (p.valor / total) * circ - hueco)
            const tramo = (
              <circle
                key={p.clave}
                cx="50"
                cy="50"
                r={radio}
                fill="none"
                stroke={p.color}
                strokeWidth="11"
                strokeDasharray={`${largo} ${circ - largo}`}
                strokeDashoffset={-acumulado}
                className="barrido"
                style={{ '--largo': `${circ}` } as CSSProperties}
              />
            )
            acumulado += (p.valor / total) * circ
            return tramo
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{centro}</div>
    </div>
  )
}

/** Medidor semicircular (por ejemplo, cuántos cierres cuadraron). */
export function Medidor({ fraccion, color, children }: { fraccion: number; color: string; children: ReactNode }) {
  const largo = Math.PI * 40
  const lleno = Math.max(0, Math.min(1, fraccion)) * largo
  return (
    <div className="relative mx-auto w-full max-w-60">
      <svg viewBox="0 0 100 56" className="w-full" aria-hidden="true">
        <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="var(--suave-2)" strokeWidth="9" strokeLinecap="round" />
        {lleno > 0 && (
          <path
            d="M10 50 A40 40 0 0 1 90 50"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${lleno} ${largo}`}
            className="barrido"
            style={{ '--largo': `${lleno}` } as CSSProperties}
          />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">{children}</div>
    </div>
  )
}
