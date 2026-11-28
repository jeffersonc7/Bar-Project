// Plantilla mínima (no es una propuesta): muestra cómo usar datos, piezas y api.registrar.
import './p-ejemplo.css'
import { cifra, columnas, icono } from './piezas.js'

export default {
  id: 'ejemplo',
  nombre: 'Ejemplo',
  inspiracion: 'plantilla',
  render(raiz, d, api) {
    raiz.innerHTML = `
      <div class="ej">
        <section class="ej-tarjeta p-entra p-viva" style="--i:0">
          <p>Efectivo en caja</p>
          <div class="ej-cifra p-cifras">${cifra(d.caja.efectivo)}</div>
        </section>
        <section class="ej-tarjeta p-entra" style="--i:1">
          <p>${icono('barras')} Ventas por semana</p>
          <div class="ej-graf">${columnas(d.ventasSemana.map((s) => s.total), { color: 'var(--p-acento)' })}</div>
        </section>
        <button type="button" class="ej-registrar">Registrar</button>
      </div>`
    raiz.querySelector('.ej-registrar').addEventListener('click', api.registrar)
  },
}
