// Piezas gráficas para las maquetas: devuelven texto SVG/HTML (sin librerías). Los colores se pasan
// como CSS (por ejemplo 'var(--p-acento)'), así cada propuesta pinta con su paleta y su modo.
// Animaciones: clases p-crece (barras), p-barrido (anillos) y p-traza (líneas), definidas en base.css.
import { dinero, dineroConSigno, dineroCorto } from './datos.js'

let contador = 0
const nuevoId = (p) => `${p}${++contador}`

/** Minigráfico de tendencia (línea + área tenue). */
export function sparkline(valores, { color = 'currentColor', alto = 32, relleno = true, grosor = 2 } = {}) {
  if (valores.length < 2) return ''
  const ancho = 100
  const max = Math.max(...valores)
  const min = Math.min(...valores, 0)
  const x = (i) => (i / (valores.length - 1)) * ancho
  const y = (v) => alto - 2 - ((v - min) / (max - min || 1)) * (alto - 4)
  const linea = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ')
  const id = nuevoId('sp')
  return `<svg class="p-svg" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${relleno ? `<path d="${linea} L${ancho},${alto} L0,${alto} Z" fill="url(#${id})"/>` : ''}
    <path class="p-traza" d="${linea}" fill="none" stroke="${color}" stroke-width="${grosor}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>
  </svg>`
}

/** Columnas (crecen al aparecer). `destacado`: índice que va con el color de realce. */
export function columnas(valores, { color = 'currentColor', colorDestacado = color, destacado = -1, riel = null, alto = 120, radio = 6, separacion = 0.35, etiquetas = null } = {}) {
  const n = valores.length
  if (!n) return ''
  const ancho = 100
  const max = Math.max(...valores, 1)
  const paso = ancho / n
  const w = paso * (1 - separacion)
  const barras = valores
    .map((v, i) => {
      const h = Math.max(1.5, (v / max) * (alto - 4))
      const x = i * paso + (paso - w) / 2
      const fondo = riel ? `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${alto}" rx="${radio}" fill="${riel}"/>` : ''
      return `${fondo}<rect class="p-crece" style="--i:${i}" x="${x.toFixed(2)}" y="${(alto - h).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${Math.min(radio, w / 2)}" fill="${i === destacado ? colorDestacado : color}"/>`
    })
    .join('')
  const textos = etiquetas
    ? `<div class="p-etiquetas" style="grid-template-columns:repeat(${n},1fr)">${etiquetas.map((e) => `<span>${e}</span>`).join('')}</div>`
    : ''
  return `<svg class="p-svg" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true">${barras}</svg>${textos}`
}

/** Línea con área (curva suave o escalonada). */
export function linea(valores, { color = 'currentColor', alto = 120, escalonada = false, relleno = true, grosor = 2.5, referencia = null, colorReferencia = 'currentColor' } = {}) {
  if (valores.length < 2) return ''
  const ancho = 100
  const max = Math.max(...valores, referencia ?? 0) * 1.08
  const x = (i) => (i / (valores.length - 1)) * ancho
  const y = (v) => alto - (v / (max || 1)) * (alto - 4)
  let d = `M0,${y(valores[0]).toFixed(2)}`
  for (let i = 1; i < valores.length; i++) {
    if (escalonada) d += ` H${x(i).toFixed(2)} V${y(valores[i]).toFixed(2)}`
    else {
      const x0 = x(i - 1)
      const x1 = x(i)
      const cx = (x0 + x1) / 2
      d += ` C${cx.toFixed(2)},${y(valores[i - 1]).toFixed(2)} ${cx.toFixed(2)},${y(valores[i]).toFixed(2)} ${x1.toFixed(2)},${y(valores[i]).toFixed(2)}`
    }
  }
  const id = nuevoId('ln')
  const ref = referencia !== null ? `<line x1="0" x2="${ancho}" y1="${y(referencia).toFixed(2)}" y2="${y(referencia).toFixed(2)}" stroke="${colorReferencia}" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : ''
  return `<svg class="p-svg" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".38"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${ref}
    ${relleno ? `<path d="${d} L${ancho},${alto} L0,${alto} Z" fill="url(#${id})"/>` : ''}
    <path class="p-traza" d="${d}" fill="none" stroke="${color}" stroke-width="${grosor}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>
  </svg>`
}

/** Dona: partes [{ valor, color }]. El centro lo pone quien la usa (posición absoluta encima). */
export function dona(partes, { grosor = 11, fondo = 'rgba(127,127,127,.18)', hueco = 1.6 } = {}) {
  const r = 40
  const circ = 2 * Math.PI * r
  const total = partes.reduce((s, p) => s + p.valor, 0)
  let acumulado = 0
  const tramos = partes
    .map((p, i) => {
      const largo = Math.max(0.6, (p.valor / (total || 1)) * circ - (partes.length > 1 ? hueco : 0))
      const s = `<circle class="p-barrido" style="--i:${i};--largo:${circ.toFixed(1)}" cx="50" cy="50" r="${r}" fill="none" stroke="${p.color}" stroke-width="${grosor}" stroke-dasharray="${largo.toFixed(2)} ${(circ - largo).toFixed(2)}" stroke-dashoffset="${(-acumulado).toFixed(2)}"/>`
      acumulado += (p.valor / (total || 1)) * circ
      return s
    })
    .join('')
  return `<svg class="p-svg p-giro" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="${fondo}" stroke-width="${grosor}"/>${tramos}</svg>`
}

/** Anillo de progreso (0 a 1). */
export function anillo(fraccion, { color = 'currentColor', fondo = 'rgba(127,127,127,.2)', grosor = 9, puntas = 'round' } = {}) {
  const r = 40
  const circ = 2 * Math.PI * r
  const lleno = Math.max(0, Math.min(1, fraccion)) * circ
  return `<svg class="p-svg p-giro" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${fondo}" stroke-width="${grosor}"/>
    <circle class="p-barrido" style="--largo:${lleno.toFixed(1)}" cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="${puntas}" stroke-dasharray="${lleno.toFixed(2)} ${circ.toFixed(2)}"/>
  </svg>`
}

/** Medidor semicircular (0 a 1). */
export function semicirculo(fraccion, { color = 'currentColor', fondo = 'rgba(127,127,127,.2)', grosor = 9 } = {}) {
  const largo = Math.PI * 40
  const lleno = Math.max(0, Math.min(1, fraccion)) * largo
  return `<svg class="p-svg" viewBox="0 0 100 56" aria-hidden="true">
    <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="${fondo}" stroke-width="${grosor}" stroke-linecap="round"/>
    <path class="p-barrido" style="--largo:${lleno.toFixed(1)}" d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-dasharray="${lleno.toFixed(2)} ${largo.toFixed(2)}"/>
  </svg>`
}

/** Cifra que "cuenta" al aparecer: pon data-contar="número" y data-formato="dinero|signo|corto|entero|porcentaje". */
export function cifra(valor, formato = 'dinero') {
  return `<span data-contar="${valor}" data-formato="${formato}">${formatear(valor, formato)}</span>`
}

function formatear(v, formato) {
  if (formato === 'signo') return dineroConSigno(v)
  if (formato === 'corto') return dineroCorto(v)
  if (formato === 'entero') return String(Math.round(v))
  if (formato === 'porcentaje') return `${Math.round(v)}%`
  return dinero(v)
}

/** Anima las cifras [data-contar] dentro de raiz (salvo "reducir movimiento"). */
export function contar(raiz) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const el of raiz.querySelectorAll('[data-contar]')) {
    const final = Number(el.dataset.contar)
    const formato = el.dataset.formato
    const inicio = performance.now()
    const paso = (t) => {
      const p = Math.min(1, (t - inicio) / 900)
      el.textContent = formatear(Math.round(final * (1 - (1 - p) ** 3) * 100) / 100, formato)
      if (p < 1) requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  }
}

/* ---------- Íconos (trazo, estilo Lucide; 24×24) ---------- */
const TRAZOS = {
  casa: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  grafico: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  barras: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  billetera: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v4h-4a2 2 0 0 0 0 4h4v3a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/>',
  banco: '<path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M2 10l10-6 10 6z"/>',
  recibo: '<path d="M5 3v18l2-1.5L9 21l2-1.5L13 21l2-1.5L17 21l2-1.5V3l-2 1.5L15 3l-2 1.5L11 3 9 4.5 7 3z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  arriba: '<path d="M7 17 17 7M7 7h10v10"/>',
  abajo: '<path d="M7 7l10 10M17 7v10H7"/>',
  entra: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  sale: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  campana: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  filtro: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  izquierda: '<path d="m15 18-6-6 6-6"/>',
  derecha: '<path d="m9 18 6-6-6-6"/>',
  cerveza: '<path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M9 12v6M13 12v6"/><path d="M14 7.5c-1 0-1.4.5-3 .5s-2-.5-3-.5-1.7 1-2.5 1A2.5 2.5 0 0 1 3 6a2.5 2.5 0 0 1 4-2 3.5 3.5 0 0 1 6 0 2.5 2.5 0 0 1 4 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8.5"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  mensaje: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  mapa: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
  hoja: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  mas_circulo: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  puntos: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  exportar: '<path d="M12 3v12M7 8l5-5 5 5M5 21h14"/>',
  estrella: '<path d="m12 2 3 7 7 .6-5.3 4.7L18.5 22 12 18l-6.5 4 1.8-7.7L2 9.6 9 9z"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  anterior: '<path d="M19 20 9 12l10-8zM5 19V5"/>',
  siguiente: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
}

/** Ícono SVG en línea (decorativo). */
export const icono = (nombre, clase = '') => `<svg class="p-icono ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] ?? ''}</svg>`
