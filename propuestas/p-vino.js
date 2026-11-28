// Propuesta "Vino": ventana de vidrio grafito, píldora de navegación, mini-fichas, tarjetas vino y héroe magenta.
import './p-vino.css'
import { dinero, dineroCorto, fechaCorta, porcentaje } from './datos.js'
import { anillo, cifra, columnas, icono, linea, sparkline } from './piezas.js'

const NAV = ['Resumen', 'Ventas', 'Gastos', 'Banco', 'Cierres', 'Más']
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function pendientes(d) {
  const a = d.porRevisar.map((m) => ({ etiqueta: 'Por revisar', titulo: `${m.corto}${m.detalle ? ' · ' + m.detalle : ''}`, monto: m.monto, pie: `${fechaCorta(m.fecha)} · ${m.persona ?? ''}` }))
  const b = d.anulados.map((m) => ({ etiqueta: 'Anulado', titulo: `${m.corto} anulado`, monto: m.monto, pie: `${fechaCorta(m.fecha)} · ${m.persona ?? ''}` }))
  const c = d.cierres.lista.filter((x) => x.diferencia !== 0).map((x) => ({ etiqueta: 'No cuadró', titulo: x.nota ?? 'Diferencia en el cierre', monto: x.diferencia, signo: true, pie: `Cierre del ${fechaCorta(x.fecha)} · ${x.persona}` }))
  return [...a, ...b, ...c].slice(0, 4)
}

export default {
  id: 'vino',
  nombre: 'Vino',
  inspiracion: 'Glassy v43',
  render(raiz, d, api) {
    const t = d.totales
    const semanas = d.ventasSemana.map((s) => s.total)
    const ultima = semanas[semanas.length - 1] ?? 0
    const record = semanas.length > 1 && ultima >= Math.max(...semanas)
    const mejor = d.ventasResumen.mejorDia
    const flujoIn = d.flujoMensual.map((m) => m.ingresos)
    const flujoOut = d.flujoMensual.map((m) => m.gastos)
    const flujoRes = d.flujoMensual.map((m) => m.resultado)
    const saldo = d.saldoDiario.map((s) => s.saldo)
    const refri = d.porCategoria.find((c) => c.corto === 'Refrigerio') ?? d.porCategoria[0]
    const cuadro = d.cierres.total ? d.cierres.cuadraron / d.cierres.total : 0
    const pend = pendientes(d)
    const recientes = d.ultimos.slice(0, 3)
    const vend = d.vendedores.slice(0, 5)

    const ficha = (i, etiqueta, valor, fmt, grafico, nota, color) => `
      <article class="vn-ficha p-entra p-viva" style="--i:${i}">
        <p class="vn-et">${etiqueta}</p>
        <div class="vn-ficha-fila">
          <strong class="vn-num p-cifras">${fmt === 'texto' ? valor : cifra(valor, fmt)}</strong>
          <span class="vn-nota">${nota ?? ''}</span>
        </div>
        <div class="vn-mini" style="color:${color}">${grafico}</div>
      </article>`
    const dl = (f) => (f == null ? '' : `<em class="${f >= 0 ? 'sube' : 'baja'}">${porcentaje(f)}</em>`)
    const fichas = [
      ficha(0, 'Efectivo en caja', d.caja.efectivo, 'dinero', sparkline(saldo, { color: 'currentColor' }), '', '#ff7aa8'),
      ficha(1, 'Entró', t.entro, 'dinero', sparkline(flujoIn, { color: 'currentColor' }), dl(d.deltas.entro), '#7ee0a0'),
      ficha(2, 'Se gastó', t.gasto, 'dinero', sparkline(flujoOut, { color: 'currentColor' }), dl(d.deltas.gasto), '#ffc857'),
      ficha(3, 'Resultado', t.resultado, 'signo', sparkline(flujoRes, { color: 'currentColor' }), dl(d.deltas.resultado), '#ff9ec4'),
      ficha(4, 'Al banco', t.alBanco, 'dinero', sparkline(semanas, { color: 'currentColor' }), '', '#9bb8ff'),
      ficha(5, 'Cierres', `${d.cierres.cuadraron}/${d.cierres.total}`, 'texto', sparkline(d.cierres.lista.slice().reverse().map((c) => 10 - Math.min(9, Math.abs(c.diferencia) * 2)), { color: 'currentColor' }), 'cuadraron', '#7ee0a0'),
    ].join('')

    const tarjetasVino = pend.length
      ? pend.map((p, i) => `
        <article class="vn-vino p-entra p-viva" style="--i:${i + 6}">
          <span class="vn-pildora">${p.etiqueta}</span>
          <h3>${esc(p.titulo)}</h3>
          <div class="vn-vino-pie"><strong class="p-cifras">${p.signo ? (p.monto > 0 ? '+' : '−') + dinero(Math.abs(p.monto)) : dinero(p.monto)}</strong><span>${esc(p.pie)}</span></div>
          <div class="vn-vino-mini">${sparkline(saldo.slice(-12 - i * 3), { color: 'rgba(255,255,255,.85)', alto: 24, relleno: false, grosor: 1.6 })}</div>
        </article>`).join('')
      : `<article class="vn-vino p-entra" style="--i:6"><span class="vn-pildora">Todo en orden</span><h3>No hay nada por revisar</h3><div class="vn-vino-pie"><strong>${icono('ok')}</strong></div></article>`

    const retoma = recientes.map((m, i) => `
      <li class="vn-fila p-entra p-viva" style="--i:${i + 10}">
        <span class="vn-av ${m.tipo}">${esc(m.iniciales || '·')}</span>
        <span class="vn-fila-t"><b>${esc(m.corto)}</b><small>${fechaCorta(m.fecha)} · ${esc(m.persona ?? '')}</small></span>
        <span class="vn-fila-m ${m.tipo === 'ingreso' ? 'sube' : ''}">${m.tipo === 'ingreso' ? '+' : m.tipo === 'gasto' ? '−' : ''}${dinero(m.monto)}</span>
      </li>`).join('')

    const pers = vend.map((v) => v.total)
    const vigilar = `
      <article class="vn-mini-card p-entra p-viva" style="--i:11">
        <p class="vn-et">${esc(refri.corto)} <span>${Math.round((refri.parte ?? 0) * 100)}%</span></p>
        <strong class="vn-num2 p-cifras">${cifra(refri.total, 'dinero')}</strong>
        <div class="vn-graf" style="color:#ffc857">${columnas(semanas.slice(-8), { color: '#ffc857', colorDestacado: '#ffe08a', destacado: semanas.slice(-8).length - 1, alto: 56, radio: 3, separacion: 0.3 })}</div>
      </article>
      <article class="vn-mini-card p-entra p-viva" style="--i:12">
        <p class="vn-et">Cierres que cuadraron</p>
        <div class="vn-anillo" style="color:#5ee08f"><span class="vn-anillo-g">${anillo(cuadro, { color: '#5ee08f', grosor: 10 })}</span><b class="p-cifras">${Math.round(cuadro * 100)}%</b></div>
      </article>
      <article class="vn-mini-card p-entra p-viva" style="--i:13">
        <p class="vn-et">Ventas por persona</p>
        <strong class="vn-num2 p-cifras">${esc(vend[0]?.nombre ?? '')}</strong>
        <div class="vn-graf">${columnas(pers, { color: 'var(--p-tinta-2)', colorDestacado: 'var(--p-tinta)', destacado: 0, alto: 56, radio: 3, separacion: 0.3 })}</div>
      </article>
      <article class="vn-mini-card p-entra p-viva" style="--i:14">
        <p class="vn-et">Para transferir</p>
        <strong class="vn-num3 p-cifras">${cifra(d.caja.paraTransferir, 'dinero')}</strong>
        <small class="vn-nota">Lo que sobra sobre el fondo de ${dineroCorto(d.caja.fondo)}</small>
      </article>
      <article class="vn-mini-card vn-solo-grande p-entra p-viva" style="--i:15">
        <p class="vn-et">Venta de hoy</p>
        <strong class="vn-num2 p-cifras">${cifra(d.hoyResumen.ventas, 'dinero')}</strong>
        <small class="vn-nota">${d.hoyResumen.movimientos} registros hoy</small>
      </article>`

    raiz.innerHTML = `
    <div class="vn">
      <div class="vn-brillo" aria-hidden="true"></div>
      <div class="vn-ventana">
        <header class="vn-barra">
          <label class="vn-buscar">${icono('buscar')}<input type="search" placeholder="Buscar…" aria-label="Buscar"></label>
          <nav class="vn-nav" aria-label="Secciones">${NAV.map((n, i) => `<button type="button" class="vn-tab${i === 0 ? ' activa' : ''}" ${i === 0 ? 'aria-current="page"' : ''}>${n}${n === 'Más' ? ' <span aria-hidden="true">▾</span>' : ''}</button>`).join('')}</nav>
          <div class="vn-der"><button type="button" class="vn-ic" aria-label="Avisos">${icono('campana')}</button><button type="button" class="vn-ic vn-ic-aj" aria-label="Ajustes">${icono('ajustes')}</button><span class="vn-yo"><i>V</i><b>Viviana</b></span></div>
        </header>

        <section class="vn-fichas" aria-label="Resumen rápido">${fichas}</section>

        <div class="vn-cuerpo">
          <aside class="vn-izq">
            <h2 class="vn-h">${icono('alerta')} Para revisar</h2>
            <div class="vn-vinos">${tarjetasVino}</div>
            <h2 class="vn-h vn-h2">Retoma donde quedaste</h2>
            <ul class="vn-filas">${retoma}</ul>
          </aside>

          <section class="vn-centro">
            <article class="vn-heroe p-entra" style="--i:7">
              <div class="vn-reflejo" aria-hidden="true"></div>
              <div class="vn-heroe-txt">
                <p class="vn-heroe-et"><span class="vn-punto"></span> Lo mejor de la semana</p>
                <div class="vn-pildoras"><span>Ventas</span>${record ? '<span>Récord</span>' : ''}<span>${esc(d.rango.texto)}</span></div>
                <h1>Esta semana se vendieron <span class="p-cifras">${cifra(ultima, 'dinero')}</span></h1>
                <p class="vn-heroe-sub">${mejor ? `El mejor día fue el ${fechaCorta(mejor.fecha)} con ${dinero(mejor.total)}. ` : ''}Promedio por día: ${dinero(d.ventasResumen.promedio)}.</p>
              </div>
              <div class="vn-heroe-graf">${linea(semanas, { color: '#fff', alto: 150, grosor: 3 })}</div>
              <div class="vn-heroe-btns">
                <button type="button" class="vn-b-blanco vn-reg">Registrar venta ${icono('arriba')}</button>
                <button type="button" class="vn-b-vidrio vn-b-exp">${icono('exportar')} <span>Exportar</span></button>
                <button type="button" class="vn-b-vidrio vn-b-mas" aria-label="Más opciones">${icono('puntos')}</button>
              </div>
            </article>

            <h2 class="vn-h vn-h3">Para vigilar</h2>
            <div class="vn-vigilar">${vigilar}</div>
          </section>
        </div>
      </div>
    </div>`

    const nav = raiz.querySelector('.vn-nav')
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('.vn-tab')
      if (!b) return
      nav.querySelectorAll('.vn-tab').forEach((x) => { x.classList.toggle('activa', x === b); x.toggleAttribute('aria-current', x === b) })
      b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
    })
    raiz.querySelector('.vn-reg').addEventListener('click', api.registrar)
  },
}
