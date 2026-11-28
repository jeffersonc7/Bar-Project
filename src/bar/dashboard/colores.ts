// Paleta de gráficos de la propuesta "Ticket de caja". El orden de los tonos (azul, naranja, verde
// azulado, ámbar, rosa, verde, violeta, rojo) es el mecanismo de seguridad para daltonismo: no se
// reordena; solo se ajustó luminosidad. Contraste medido (fórmula WCAG) contra el papel del ticket:
//   claro (#fffdf8): todos ≥ 3.5:1 (el naranja pasó de #eb6834, 3.1:1, a #d65a26, 3.9:1).
//   oscuro (#1e1a16): todos ≥ 4.3:1.
// El color sigue a la categoría (por id), nunca a su posición en el ranking.
import type { CategoriaBasica } from './calculos'

const CATEGORICO_CLARO = ['#2a78d6', '#d65a26', '#139a6c', '#b87800', '#d4568a', '#008300', '#6250d6', '#e34948']
const CATEGORICO_OSCURO = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#26b23f', '#9085e9', '#e66767']

export interface ColoresGrafico {
  /** Color del papel del ticket (borde de los puntos y de las barras apiladas). */
  superficie: string
  grid: string
  eje: string
  texto: string
  cursor: string
  /** Tinta del ticket: la línea del saldo se "imprime" con ella. */
  tinta: string
  /** Entradas de dinero (tinta azul). */
  ingreso: string
  /** Salidas de dinero (tinta roja). */
  gasto: string
  /** Riel detrás de las columnas (la parte "vacía" de cada barra). */
  riel: string
  serie: string[]
}

export function coloresGrafico(oscuro: boolean): ColoresGrafico {
  return oscuro
    ? {
        superficie: '#1e1a16',
        grid: 'rgba(243, 235, 221, 0.09)',
        eje: 'rgba(243, 235, 221, 0.25)',
        texto: '#a69a87',
        cursor: 'rgba(243, 235, 221, 0.06)',
        tinta: '#f3ebdd',
        ingreso: '#9cc8f5',
        gasto: '#ff9a85',
        riel: 'rgba(243, 235, 221, 0.06)',
        serie: CATEGORICO_OSCURO,
      }
    : {
        superficie: '#fffdf8',
        grid: 'rgba(29, 26, 22, 0.1)',
        eje: 'rgba(29, 26, 22, 0.3)',
        texto: '#675e51',
        cursor: 'rgba(29, 26, 22, 0.05)',
        tinta: '#1d1a16',
        ingreso: '#1d5fa3',
        gasto: '#a93524',
        riel: 'rgba(29, 26, 22, 0.07)',
        serie: CATEGORICO_CLARO,
      }
}

/**
 * Color fijo de cada categoría de gasto según su orden por id. Empieza en el 2.º color: el 1.º (azul)
 * es el de los ingresos y un gasto azul se confundía con ellos. Hoy hay 6 categorías de gasto
 * (colores 2 a 7); el 8.º es el rojo de "se gastó", así que una 7.ª categoría necesitaría revisar la paleta.
 */
export function colorDeCategoria(id: number, categoriasGasto: CategoriaBasica[], colores: ColoresGrafico): string {
  const orden = categoriasGasto.map((c) => c.id).sort((a, b) => a - b)
  const i = orden.indexOf(id) + 1
  return i >= 1 && i < colores.serie.length ? colores.serie[i] : colores.texto
}
