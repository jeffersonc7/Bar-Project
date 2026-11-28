import { describe, expect, it } from 'vitest'
import { colorDeCategoria, coloresGrafico } from '../src/bar/dashboard/colores'

describe('colores de categorías de gasto', () => {
  const colores = coloresGrafico(false)
  const gastos = [5, 6, 7, 8, 9, 10].map((id) => ({ id, nombre: `c${id}`, tipo: 'gasto' as const }))

  it('empiezan en el 2.º color: el 1.º (azul) es el de los ingresos', () => {
    expect(colorDeCategoria(5, gastos, colores)).toBe(colores.serie[1])
    expect(colorDeCategoria(10, gastos, colores)).toBe(colores.serie[6])
    for (const g of gastos) expect(colorDeCategoria(g.id, gastos, colores)).not.toBe(colores.ingreso)
  })

  it('el color sigue al id, no al orden en que llegan', () => {
    expect(colorDeCategoria(7, [...gastos].reverse(), colores)).toBe(colorDeCategoria(7, gastos, colores))
  })

  it('una categoría desconocida o fuera de paleta cae al gris del texto', () => {
    expect(colorDeCategoria(99, gastos, colores)).toBe(colores.texto)
    const muchas = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, nombre: 'x', tipo: 'gasto' as const }))
    expect(colorDeCategoria(9, muchas, colores)).toBe(colores.texto)
  })
})
