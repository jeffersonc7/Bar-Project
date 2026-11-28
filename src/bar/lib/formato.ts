import { FECHA_MINIMA, ZONA_HORARIA } from './config'

const numero = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** A centavos, mitad hacia arriba. El 1e-9 corrige casos como 82.675 * 100 = 8267.499999… */
export function redondear(valor: number): number {
  const signo = valor < 0 ? -1 : 1
  const r = (signo * Math.round(Math.abs(valor) * 100 + 1e-9)) / 100
  return r === 0 ? 0 : r
}

/** true si el valor se muestra como $0.00 (así -0.004 no sale como "−$0.00"). */
const seVeCero = (valor: number) => numero.format(Math.abs(valor)) === '0.00'

/** $1,234.50 (con signo menos tipográfico si es negativo). */
export function dinero(valor: number): string {
  const signo = valor < 0 && !seVeCero(valor) ? '−' : ''
  return `${signo}$${numero.format(Math.abs(valor))}`
}

/** Igual que dinero() pero con + explícito para resultados positivos. */
export function dineroConSigno(valor: number): string {
  return valor > 0 && !seVeCero(valor) ? `+${dinero(valor)}` : dinero(valor)
}

/** Etiquetas de eje: $0, $250, $1.2K. */
export function dineroEje(valor: number): string {
  const abs = Math.abs(valor)
  const signo = valor < 0 && Math.round(abs) > 0 ? '−' : ''
  if (abs >= 1000) return `${signo}$${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(/\.0$/, '')}K`
  return `${signo}$${Math.round(abs)}`
}

/** Fecha de hoy en el bar (Ecuador), formato YYYY-MM-DD. */
export function hoyEnBar(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora)
}

/** Fecha YYYY-MM-DD que existe en el calendario (no 2026-02-31) y no es anterior a FECHA_MINIMA. */
export function fechaValida(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const anio = Number(m[1])
  const mes = Number(m[2])
  const dia = Number(m[3])
  if (iso < FECHA_MINIMA) return false
  const d = new Date(Date.UTC(anio, mes - 1, dia))
  return d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

function aFecha(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`)
}

const fmtDia = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fmtDiaAnio = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fmtMes = new Intl.DateTimeFormat('es-EC', { month: 'short', timeZone: 'UTC' })
const fmtMesAnio = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtDiaSemana = new Intl.DateTimeFormat('es-EC', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

const sinPunto = (texto: string) => texto.replace(/\./g, '')

/** Formatea una fecha; si viene rota (p. ej. un año 0001 en los datos) muestra el texto tal cual en vez de tumbar la pantalla. */
function formatear(fmt: Intl.DateTimeFormat, iso: string): string {
  try {
    return fmt.format(aFecha(iso))
  } catch {
    return iso
  }
}

/** "29 may" */
export function fechaCorta(iso: string): string {
  return sinPunto(formatear(fmtDia, iso))
}

/** "29 may 2026" */
export function fechaConAnio(iso: string): string {
  return sinPunto(formatear(fmtDiaAnio, iso))
}

/** "viernes, 29 de mayo" */
export function fechaLarga(iso: string): string {
  return formatear(fmtDiaSemana, iso)
}

/** "2026-03" -> "mar" */
export function mesCorto(mes: string): string {
  return sinPunto(formatear(fmtMes, `${mes}-01`))
}

/** "2026-03" -> "marzo de 2026" */
export function mesLargo(mes: string): string {
  return formatear(fmtMesAnio, `${mes}-01`)
}

const fmtHora = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONA_HORARIA })

/** Hora local corta, para "Actualizado 14:05". */
export function horaCorta(fecha: Date): string {
  return fmtHora.format(fecha)
}

/** "de las 14:05" (y "de la 01:05": la 1 va en singular). */
export function deLaHora(fecha: Date): string {
  const hora = horaCorta(fecha)
  return `${hora.startsWith('01:') ? 'de la' : 'de las'} ${hora}`
}
