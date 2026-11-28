// Aurora: rejilla bento de vidrio esmerilado sobre un fondo de aurora que se mueve muy despacio.
import './p-aurora.css'
import { dinero, fechaCorta, porcentaje } from './datos.js'
import { anillo, cifra, columnas, dona, icono, linea } from './piezas.js'

const COLORES_DONA = ['var(--au-c1)', 'var(--au-c2)', 'var(--au-c3)', 'var(--au-c4)', 'var(--au-c5)', 'var(--au-c6)']

const delta = (f, malo = false) => {
  if (f === null || f === undefined) return '<span class="au-delta au-delta-n">sin dato previo</span>'
  const sube = f >= 0
  const mal = malo ? sube : !sube
  return `<span class="au-delta ${mal ? 'au-delta-mal' : 'au-delta-bien'}">${icono(sube ? 'arriba' : 'abajo')}${porcentaje(f)}</span>`
}

const baldosa = (area, i, titulo, ico, cuerpo, extra = '') =>
  `<section class="au-b au-${area} p-entra" style="--i:${i}" ${extra}>
    <header class="au-tit"><span class="au-ico">${icono(ico)}</span><h2>${titulo}</h2></header>
    ${cuerpo}
  </section>`

export default {
  id: 'aurora',
  nombre: 'Aurora',
  inspiracion: 'Bento de vidrio',
  render(raiz, d, api) {
    const t = d.totales
    const fondoFrac = d.caja.efectivo ? Math.min(1, d.caja.fondo / d.caja.efectivo) : 1
    const semanas = d.ventasSemana.slice(-8)
    const mejor = semanas.reduce((m, s, i) => (s.total > semanas[m].total ? i : m), 0)
    const dias = d.saldoDiario.map((s) => s.saldo)
    const catTop = d.porCategoria.slice(0, 6)
    const vend = d.vendedores.slice(0, 5)
    const maxV = Math.max(...vend.map((v) => v.total), 1)
    const cierresFrac = d.cierres.total ? d.cierres.cuadraron / d.cierres.total : 0
    const mejorEtq = semanas[mejor] ? fechaCorta(semanas[mejor].semana) : ''

    const cifras4 = [
      ['Entró', t.entro, d.deltas.entro, false, 'entra'],
      ['Se gastó', t.gasto, d.deltas.gasto, true, 'sale'],
      ['Resultado', t.resultado, d.deltas.resultado, false, 'grafico'],
      ['Al banco', t.alBanco, null, false, 'banco'],
    ]

    raiz.innerHTML = `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs>
          <linearGradient id="au-col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--au-c2)"/><stop offset="1" stop-color="var(--au-c1)"/></linearGradient>
          <linearGradient id="au-col-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--au-c4)"/><stop offset="1" stop-color="var(--au-c2)"/></linearGradient>
          <linearGradient id="au-anillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--au-c1)"/><stop offset=".55" stop-color="var(--au-c2)"/><stop offset="1" stop-color="var(--au-c4)"/></linearGradient>
          <linearGradient id="au-anillo2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--au-c3)"/><stop offset="1" stop-color="var(--au-c1)"/></linearGradient>
        </defs>
      </svg>
      <div class="au-aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="au-pagina">
        <header class="au-cab">
          <div class="au-marca"><span class="au-logo">${icono('cerveza')}</span><strong>Caja del Bar</strong></div>
          <span class="au-periodo">${icono('calendario')}<span>${d.rango.texto}</span></span>
          <button type="button" class="au-registrar"><span>${icono('mas')}Registrar</span></button>
        </header>

        <div class="au-rejilla">
          ${baldosa('caja', 0, 'Efectivo en caja', 'billetera', `
            <div class="au-caja-cuerpo">
              <div class="au-caja-izq">
                <div class="au-enorme p-cifras">${cifra(d.caja.efectivo)}</div>
                <div class="au-pildora">${icono('banco')}<span>Para transferir <b class="p-cifras">${cifra(d.caja.paraTransferir)}</b></span></div>
                <p class="au-nota">Hoy se vendió <b>${dinero(d.hoyResumen.ventas)}</b></p>
              </div>
              <div class="au-anillo-g" role="img" aria-label="Fondo cubierto">
                ${anillo(fondoFrac, { color: 'url(#au-anillo)', fondo: 'var(--au-riel)', grosor: 10 })}
                <div class="au-anillo-c">${icono('ok')}<strong>Fondo</strong><span>cubierto</span></div>
              </div>
            </div>`, 'data-glow')}

          ${baldosa('sem', 1, 'Ventas por semana', 'barras', `
            <div class="au-graf-sem">${columnas(semanas.map((s) => s.total), { color: 'url(#au-col)', colorDestacado: 'url(#au-col-top)', destacado: mejor, riel: 'var(--au-riel)', alto: 140, radio: 5, separacion: 0.5 })}</div>
            <p class="au-nota">${icono('estrella')}<span>Mejor semana: <b>${dinero(semanas[mejor]?.total ?? 0)}</b> <small>(del ${mejorEtq})</small></span></p>`)}

          ${baldosa('cier', 2, 'Cierres', 'ok', `
            <div class="au-centro">
              <div class="au-anillo-m">${anillo(cierresFrac, { color: 'url(#au-anillo2)', fondo: 'var(--au-riel)', grosor: 11 })}<div class="au-anillo-c"><strong class="p-cifras">${d.cierres.cuadraron}/${d.cierres.total}</strong></div></div>
              <p class="au-nota">cuadraron</p>
            </div>`)}

          ${baldosa('rev', 3, 'Por revisar', 'alerta', `
            <div class="au-centro">
              <div class="au-num p-cifras">${cifra(d.porRevisar.length, 'entero')}</div>
              <div class="au-chips"><span class="au-chip">${icono('recibo')}Factura</span><span class="au-chip">${icono('persona')}Monto</span></div>
            </div>`)}

          ${baldosa('dia', 4, 'Efectivo día a día', 'grafico', `
            <div class="au-graf-dia">${linea(dias, { color: 'var(--au-c1)', alto: 130, escalonada: true, referencia: d.caja.fondo, colorReferencia: 'var(--au-ref)', grosor: 2.5 })}</div>
            <p class="au-nota au-ref"><i></i>Desde aquí conviene llevar al banco</p>`)}

          ${baldosa('gas', 5, 'En qué se gastó', 'recibo', `
            <div class="au-gasto">
              <div class="au-dona">${dona(catTop.map((c, i) => ({ valor: c.total, color: COLORES_DONA[i] })), { grosor: 13, fondo: 'var(--au-riel)' })}<div class="au-anillo-c"><span>Total</span><strong class="p-cifras">${dinero(t.gasto)}</strong></div></div>
              <ul class="au-leyenda">${catTop.map((c, i) => `<li><i style="background:${COLORES_DONA[i]}"></i><span>${c.corto}</span><b class="p-cifras">${Math.round(c.parte * 100)}%</b></li>`).join('')}</ul>
            </div>`)}

          ${baldosa('cif', 6, 'Resumen del periodo', 'lista', `
            <div class="au-cuatro">${cifras4.map(([n, v, dl, malo, ic], i) => `
              <div class="au-c4"><span class="au-c4-n">${icono(ic)}${n}</span><strong class="p-cifras">${cifra(v)}</strong>${i === 3 ? '<span class="au-delta au-delta-n">en el periodo</span>' : delta(dl, malo)}</div>`).join('')}</div>`)}

          ${baldosa('ven', 7, 'Quién vendió', 'persona', `
            <div class="au-avatares">${vend.map((v, i) => `<span class="au-av" style="--k:${i}" title="${v.nombre}">${v.iniciales}</span>`).join('')}</div>
            <ul class="au-barras">${vend.map((v, i) => `<li><span class="au-bn">${v.nombre}</span><span class="au-riel"><i class="au-relleno" style="--w:${(v.total / maxV) * 100}%;--i:${i}"></i></span><b class="p-cifras">${dinero(v.total)}</b></li>`).join('')}</ul>`)}

          ${baldosa('ult', 8, 'Últimos registros', 'lista', `
            <ul class="au-lista">${d.ultimos.slice(0, 7).map((m) => `
              <li class="${m.anulado ? 'au-anul' : ''}">
                <span class="au-ini">${m.iniciales}</span>
                <span class="au-lt"><b>${m.corto}</b><small>${fechaCorta(m.fecha)}${m.detalle ? ' · ' + m.detalle : ''}</small></span>
                ${m.revisar ? `<span class="au-rev">${icono('alerta')}</span>` : ''}
                <span class="au-monto au-${m.tipo} p-cifras">${m.tipo === 'ingreso' ? '+' : m.tipo === 'gasto' ? '−' : '→ '}${dinero(m.monto)}</span>
              </li>`).join('')}</ul>`)}
        </div>
      </div>`

    raiz.querySelector('.au-registrar').addEventListener('click', api.registrar)

    // Brillo que sigue al puntero (solo con mouse).
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      for (const b of raiz.querySelectorAll('.au-b')) {
        b.addEventListener('pointermove', (e) => {
          const r = b.getBoundingClientRect()
          b.style.setProperty('--mx', `${e.clientX - r.left}px`)
          b.style.setProperty('--my', `${e.clientY - r.top}px`)
        })
      }
    }
  },
}
