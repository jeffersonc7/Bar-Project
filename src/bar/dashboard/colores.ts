// Paleta de gráficos. El orden de los tonos (azul, naranja, verde azulado, ámbar, rosa, verde, violeta,
// rojo) es el mecanismo de seguridad para daltonismo: no se reordena. Solo se ajustó la luminosidad de
// los tonos que no llegaban a 3:1 contra la tarjeta (comprobado con la fórmula de contraste WCAG):
//   oscuro (tarjeta de vidrio ≈ #262a27): el verde #6 pasó de #008300 (2.9:1) a #26b23f (5.2:1).
//   claro  (tarjeta ≈ #f9faf9): verde azulado, ámbar y rosa (#3, #4, #5) estaban en 2.1–2.7:1 y ahora superan 3.4:1.
// El color sigue a la categoría (por id), nunca a su posición en el ranking.
import type { CategoriaBasica } from './calculos'

const CATEGORICO_CLARO = ['#2a78d6', '#eb6834', '#139a6c', '#b87800', '#d4568a', '#008300', '#6250d6', '#e34948']
const CATEGORICO_OSCURO = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#26b23f', '#9085e9', '#e66767']

export interface ColoresGrafico {
  /** Color aparente de la tarjeta (para el borde de los puntos y de las barras apiladas). */
  superficie: string
  grid: string
  eje: string
  texto: string
  cursor: string
  /** Entradas de dinero (par divergente celeste/salmón en oscuro, azul/rojo en claro). */
  ingreso: string
  /** Salidas de dinero. */
  gasto: string
  /** Riel gris detrás de las columnas (la parte "vacía" de cada barra). */
  riel: string
  /** Color de realce del estilo (la mejor semana, el arco del medidor). */
  destacado?: string
  serie: string[]
}

export function coloresGrafico(oscuro: boolean): ColoresGrafico {
  return oscuro
    ? {
        superficie: '#262a27',
        grid: 'rgba(255, 255, 255, 0.08)',
        eje: 'rgba(255, 255, 255, 0.2)',
        texto: 'rgba(243, 246, 242, 0.62)',
        cursor: 'rgba(255, 255, 255, 0.06)',
        ingreso: '#8fd0ff',
        gasto: '#ff9b85',
        riel: 'rgba(255, 255, 255, 0.06)',
        serie: CATEGORICO_OSCURO,
      }
    : {
        superficie: '#f9faf9',
        grid: 'rgba(20, 32, 24, 0.09)',
        eje: 'rgba(20, 32, 24, 0.25)',
        texto: '#5b675f',
        cursor: 'rgba(20, 32, 24, 0.05)',
        ingreso: '#2a78d6',
        gasto: '#e34948',
        riel: 'rgba(20, 32, 24, 0.06)',
        serie: CATEGORICO_CLARO,
      }
}

/**
 * Color fijo de cada categoría de gasto según su orden por id. Empieza en el 2.º color: el 1.º (azul)
 * es el de los ingresos y un gasto azul se confundía con ellos (defecto de v2, corregido ya en la rama
 * solvik-style). Hoy hay 6 categorías de gasto (colores 2 a 7); el 8.º es el rojo de "se gastó", así que
 * una 7.ª categoría necesitaría revisar la paleta.
 */
export function colorDeCategoria(id: number, categoriasGasto: CategoriaBasica[], colores: ColoresGrafico): string {
  const orden = categoriasGasto.map((c) => c.id).sort((a, b) => a - b)
  const i = orden.indexOf(id) + 1
  return i >= 1 && i < colores.serie.length ? colores.serie[i] : colores.texto
}

/**
 * Colores de los gráficos tomados de los tokens del estilo y modo actuales (--graf-* en el CSS), para
 * que cada propuesta pinte sus gráficos con su paleta. La paleta categórica (orden de tonos para
 * daltonismo) se mantiene; si el CSS no está disponible (pruebas en Node), se usa coloresGrafico().
 */
export function coloresDesdeCss(oscuro: boolean): ColoresGrafico {
  const base = coloresGrafico(oscuro)
  if (typeof document === 'undefined') return base
  const css = getComputedStyle(document.documentElement)
  const leer = (nombre: string, respaldo: string) => css.getPropertyValue(nombre).trim() || respaldo
  return {
    ...base,
    superficie: leer('--graf-superficie', base.superficie),
    grid: leer('--graf-grid', base.grid),
    eje: leer('--graf-eje', base.eje),
    texto: leer('--graf-texto', base.texto),
    cursor: leer('--graf-cursor', base.cursor),
    ingreso: leer('--graf-ingreso', base.ingreso),
    gasto: leer('--graf-gasto', base.gasto),
    riel: leer('--graf-riel', base.riel),
    destacado: leer('--graf-destacado', base.ingreso),
  }
}
