// Paleta de gráficos. El orden de los tonos (azul, naranja, verde azulado, ámbar, rosa, verde, violeta,
// rojo) es el mecanismo de seguridad para daltonismo: no se reordena; solo cambia la luminosidad.
// Propuesta "Pizarra y cuaderno" (contraste WCAG medido contra la tarjeta de cada modo):
//   pizarra (tarjeta ≈ #252f2a): tizas de colores, todas entre 6.5:1 y 9.4:1.
//   cuaderno (papel ≈ #fffdf6): tintas, todas entre 4.2:1 y 6.7:1.
// El color sigue a la categoría (por id), nunca a su posición en el ranking.
import type { CategoriaBasica } from './calculos'

const CATEGORICO_CLARO = ['#1f5fbf', '#c4561d', '#0f8a66', '#a86f00', '#c2457a', '#2f7d1f', '#5b45c2', '#c0392b']
const CATEGORICO_OSCURO = ['#8ec5f0', '#f5b07a', '#7fd8b6', '#f3d27a', '#f2a2c0', '#a6dd8a', '#c0b0f2', '#f29a96']

export interface ColoresGrafico {
  /** Color aparente de la tarjeta (para el borde de los puntos y de las barras apiladas). */
  superficie: string
  grid: string
  eje: string
  texto: string
  cursor: string
  /** Entradas de dinero (tiza celeste en la pizarra, tinta azul en el cuaderno). */
  ingreso: string
  /** Salidas de dinero. */
  gasto: string
  /** Riel gris detrás de las columnas (la parte "vacía" de cada barra). */
  riel: string
  serie: string[]
}

export function coloresGrafico(oscuro: boolean): ColoresGrafico {
  return oscuro
    ? {
        superficie: '#252f2a',
        grid: 'rgba(238, 240, 230, 0.16)',
        eje: 'rgba(238, 240, 230, 0.3)',
        texto: 'rgba(238, 240, 230, 0.66)',
        cursor: 'rgba(238, 240, 230, 0.06)',
        ingreso: '#9fd0f5',
        gasto: '#f5a3a3',
        riel: 'rgba(238, 240, 230, 0.07)',
        serie: CATEGORICO_OSCURO,
      }
    : {
        superficie: '#fffdf6',
        grid: '#c9dcee',
        eje: '#b9ae96',
        texto: '#6a6457',
        cursor: 'rgba(40, 36, 28, 0.05)',
        ingreso: '#1f4fa8',
        gasto: '#b8322a',
        riel: 'rgba(40, 36, 28, 0.06)',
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
