// Propuesta "Ámbar": recrea Glassy Dashboard V7 + CRM (vidrio tostado sobre interior cálido difuminado).
import './p-ambar.css'
import { cifra, semicirculo, sparkline, icono } from './piezas.js'
import { dinero, dineroCorto, fechaCorta } from './datos.js'

const TONOS = [
  ['#ff9a4d', '#b8480f'], ['#e9b872', '#8a5a1e'], ['#e58a7b', '#9b3d33'], ['#9bc28a', '#4f7a43'], ['#c9a0dc', '#7a4a93'], ['#7fb7c9', '#3d6f82'],
]
const tono = (n) => TONOS[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % TONOS.length]
const avatar = (nombre, ini, cls = '') => {
  const [a, b] = tono(nombre)
  return `<span class="am-av ${cls}" style="--a:${a};--b:${b}" aria-hidden="true">${ini}</span>`
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const PESTANAS = [
  ['todos', 'Todos'], ['ventas', 'Ventas'], ['gastos', 'Gastos'], ['banco', 'Banco'], ['revisar', 'Por revisar'],
]

function estado(m) {
  if (m.revisar) return ['ambar', 'Por revisar']
  if (m.tipo === 'ingreso') return ['verde', 'Cobrado']
  if (m.tipo === 'gasto') return ['rojo', 'Pagado']
  return ['azul', 'Depositado']
}

/** Curva suave (mismas tangentes horizontales que `linea`) sobre x,y en 0..100. */
function curva(pts) {
  // Catmull-Rom → Bézier: curva suave que pasa por todos los puntos
  let s = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    s += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`
  }
  return s
}

function graficaLineas(d) {
  // Semana a semana (13 puntos): con 3 meses la curva quedaba casi recta.
  const meses = d.flujoSemanal?.length > 2 ? d.flujoSemanal : d.flujoMensual
  const series = [
    { k: 'ingresos', nombre: 'Entró', color: 'var(--am-c1)' },
    { k: 'gastos', nombre: 'Se gastó', color: 'var(--am-c2)' },
    { k: 'resultado', nombre: 'Resultado', color: 'var(--am-c3)' },
  ]
  const valores = meses.flatMap((m) => series.map((s) => m[s.k]))
  const tope = Math.max(...valores, 1)
  const piso = Math.min(0, ...valores)
  const max = tope * 1.12
  const x = (i) => 7 + (i * 86) / (meses.length - 1)
  const y = (v) => 94 - ((v - piso) / (max - piso)) * 88
  const guias = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ top: y(piso + (tope - piso) * f), val: piso + (tope - piso) * f }))
  const rejilla = guias
    .map((g) => `<line x1="0" x2="100" y1="${g.top.toFixed(2)}" y2="${g.top.toFixed(2)}" stroke="var(--p-linea)" stroke-width="1" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>`)
    .join('')
  const ejeY = guias.map((g) => `<span style="top:${g.top.toFixed(2)}%">${dineroCorto(g.val)}</span>`).join('')
  const lineas = series
    .map((s, si) => {
      const pts = meses.map((m, i) => [x(i), y(m[s.k])])
      const trazo = curva(pts)
      return `<g class="am-serie" data-serie="${s.k}" style="--c:${s.color}">
        <path class="am-area" d="${trazo} L${x(meses.length - 1)},94 L${x(0)},94 Z" fill="url(#am-g${si})" style="--i:${si}"/>
        <path class="p-traza am-trazo" style="--i:${si}" d="${trazo}" fill="none" stroke="${s.color}" stroke-width="2.6" vector-effect="non-scaling-stroke" stroke-linecap="round" pathLength="1"/>
      </g>`
    })
    .join('')
  const defs = series
    .map((s, i) => `<linearGradient id="am-g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".22"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`)
    .join('')
  const puntos = series
    .map((s, si) =>
      meses
        .map((m, i) => (i === meses.length - 1 || meses.length <= 4 ? `<span class="am-punto" data-serie="${s.k}" style="left:${x(i)}%;top:${y(m[s.k])}%;--c:${s.color};--i:${si + i}" title="${s.nombre} en ${m.corto}: ${dinero(m[s.k])}"></span>` : ''))
        .join(''),
    )
    .join('')
  const salto = meses.length > 6 ? 3 : 1
  const ejeX = meses.map((m, i) => ((meses.length - 1 - i) % salto === 0 ? `<span style="left:${x(i)}%">${m.corto}</span>` : '')).join('')
  const leyenda = series
    .map((s) => `<button type="button" class="am-ley" aria-pressed="true" data-serie="${s.k}" style="--c:${s.color}"><i></i>${s.nombre}</button>`)
    .join('')
  return { leyenda, html: `<div class="am-graf-caja"><div class="am-ejey">${ejeY}</div>
    <div class="am-graf"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs>${defs}</defs>${rejilla}${lineas}</svg>${puntos}</div>
    <div class="am-ejex">${ejeX}</div></div>` }
}

export default {
  id: 'ambar',
  nombre: 'Ámbar',
  inspiracion: 'Glassy V7 CRM',
  render(raiz, d, api) {
    const v = d.vendedores[0]
    const lista = d.cierres
    const pct = lista.total ? Math.round((lista.cuadraron / lista.total) * 100) : 0
    const maxCat = Math.max(...d.porCategoria.map((c) => c.total), 1)
    const g = graficaLineas(d)
    const spark = v.semanas?.length ? v.semanas : d.ventasSemana.map((s) => s.total * (v.total / (d.ventasResumen.total || 1)))
    const hora = () => new Intl.DateTimeFormat('es-EC', { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date())
    let pestana = 'todos'
    let consulta = ''

    raiz.innerHTML = `
      <div class="am-fondo" aria-hidden="true"></div>
      <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
        <linearGradient id="am-medidor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--am-verde-2)"/><stop offset="1" stop-color="var(--am-verde)"/></linearGradient></defs></svg>
      <div class="am-pagina">
        <header class="am-barra p-entra" style="--i:0">
          <span class="am-logo" aria-hidden="true">${icono('cerveza')}</span>
          <nav class="am-migas" aria-label="Ubicación"><b>Caja del Bar</b><span>${icono('derecha')}</span><span class="am-actual">Resumen</span></nav>
          <label class="am-busca"><span class="p-solo-lector">Buscar</span>${icono('buscar')}<input type="search" placeholder="Buscar movimientos, personas o montos…" autocomplete="off"></label>
          <button type="button" class="am-ico am-btn-busca" aria-label="Buscar" aria-expanded="false">${icono('buscar')}</button>
          <button type="button" class="am-nuevo" data-registrar>${icono('mas')}<span>Nuevo</span></button>
          <button type="button" class="am-ico am-campana" aria-label="Avisos (${d.porRevisar.length} por revisar)">${icono('campana')}<i></i></button>
          <time class="am-hora">${hora()}</time>
        </header>

        <div class="am-cuerpo">
          <aside class="am-riel p-entra" style="--i:1" aria-label="Menú">
            <button type="button" class="am-ico es-activo" aria-label="Resumen">${icono('casa')}</button>
            <button type="button" class="am-ico" aria-label="Gráficos">${icono('grafico')}</button>
            <button type="button" class="am-ico" aria-label="Efectivo">${icono('billetera')}</button>
            <button type="button" class="am-ico" aria-label="Banco">${icono('banco')}</button>
            <button type="button" class="am-ico" aria-label="Cierres">${icono('recibo')}</button>
            <button type="button" class="am-ico" aria-label="Personas">${icono('persona')}</button>
            <span class="am-riel-sep"></span>
            <button type="button" class="am-ico" aria-label="Ajustes">${icono('ajustes')}</button>
          </aside>

          <main class="am-centro">
            <div class="am-titulo p-entra" style="--i:1">
              <div>
                <h1>Así va la caja <span class="am-chip-emoji">${icono('cerveza')}</span></h1>
                <p>${esc(d.rango.texto)}</p>
              </div>
              <button type="button" class="am-nuevo am-nuevo-t" data-registrar>${icono('mas_circulo')}<span>Registrar venta</span></button>
            </div>

            <div class="am-rejilla">
              <section class="am-tarjeta am-perfil p-entra p-viva" style="--i:2" aria-label="Vendedora estrella">
                <div class="am-perfil-top"><span class="am-etiqueta">${icono('estrella')} Estrella de ventas</span><span class="am-pill verde"><i></i>Activa</span></div>
                <div class="am-perfil-id">
                  ${avatar(v.nombre, esc(v.nombre.slice(0, 2).toUpperCase()), 'grande')}
                  <div><h2>${esc(v.nombre)}</h2><p>Vendió <b class="p-cifras">${cifra(v.total)}</b> en el periodo</p><small>${v.ventas} ventas · ${dinero(v.total / v.ventas)} cada una</small></div>
                </div>
                <div class="am-mini"><div class="am-mini-t"><span>Sus ventas por semana</span><span class="am-pill ambar">${dineroCorto(spark[spark.length - 1])} esta semana</span></div>
                  <div class="am-mini-g">${sparkline(spark, { color: 'var(--am-c1)', alto: 44, grosor: 2.4 })}</div></div>
                <div class="am-insignias"><span class="am-pill ambar">${icono('estrella')} Más ventas</span><span class="am-pill neutro">${icono('calendario')} Mejor sábado</span><span class="am-pill neutro">${icono('ok')} ${lista.cuadraron} cierres al día</span></div>
                <div class="am-perfil-btns">
                  <button type="button" class="am-btn primario" data-ver>${icono('recibo')}<span>Ver sus ventas</span></button>
                  <button type="button" class="am-btn" data-felicitar>${icono('mensaje')}<span>Felicitar</span></button>
                </div>
              </section>

              <div class="am-fichas">
                <section class="am-tarjeta am-ficha p-entra p-viva" style="--i:3"><span class="am-etiqueta">Efectivo en caja</span>
                  <div class="am-valor p-cifras">${cifra(d.caja.efectivo)}</div><span class="am-pill verde">${icono('billetera')} Fondo ${dinero(d.caja.fondo)}</span></section>
                <section class="am-tarjeta am-ficha p-entra p-viva" style="--i:4"><span class="am-etiqueta">Para transferir</span>
                  <div class="am-valor p-cifras">${cifra(d.caja.paraTransferir)}</div><span class="am-pill ambar">${icono('banco')} Al banco</span></section>
              </div>

              <section class="am-tarjeta am-curvas p-entra p-viva" style="--i:3" aria-label="Cómo crece la caja">
                <div class="am-cab"><div><h2>Cómo crece la caja</h2><p>Lo que entró, lo que se gastó y lo que quedó, semana a semana</p></div><div class="am-leyenda">${g.leyenda}</div></div>
                ${g.html}
              </section>

              <section class="am-tarjeta am-medidor p-entra p-viva" style="--i:4" aria-label="Cierres que cuadraron">
                <div class="am-cab"><div><h2>Cierres que cuadraron</h2><p>Cuando la plata del cajón coincide</p></div></div>
                <div class="am-gauge">${semicirculo(pct / 100, { color: 'url(#am-medidor)', fondo: 'var(--am-pista)', grosor: 9 })}
                  <div class="am-gauge-n"><strong class="p-cifras">${cifra(pct, 'porcentaje')}</strong><span>${lista.cuadraron} de ${lista.total} cierres</span></div></div>
                <div class="am-gauge-pie"><span class="am-pill verde">${icono('ok')} ${pct >= 85 ? 'Muy bien' : 'Se puede mejorar'}</span><span class="am-pill neutro">${lista.total - lista.cuadraron} con diferencia</span></div>
              </section>

              <section class="am-tarjeta am-barras p-entra p-viva" style="--i:5" aria-label="En qué se gastó">
                <div class="am-cab"><div><h2>En qué se gastó</h2><p>Total ${dinero(d.totales.gasto)}</p></div></div>
                <ul>${d.porCategoria
                  .map((c, i) => `<li><div class="am-fila-t"><span>${esc(c.corto)}</span><b class="p-cifras">${dinero(c.total)}</b></div><div class="am-pista"><i style="--w:${((c.total / maxCat) * 100).toFixed(1)}%;--i:${i}"></i></div></li>`)
                  .join('')}</ul>
              </section>

              <section class="am-tarjeta am-tabla p-entra" style="--i:6" aria-label="Últimos movimientos">
                <div class="am-cab am-cab-tabla"><div><h2>Últimos movimientos</h2><p class="am-cuenta"></p></div>
                  <div class="am-tabs" role="tablist" aria-label="Filtrar movimientos">${PESTANAS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === 'todos'}">${t}${k === 'revisar' ? `<em>${d.porRevisar.length}</em>` : ''}</button>`).join('')}</div></div>
                <div class="am-lista-cab" aria-hidden="true"><span>Persona</span><span>Categoría</span><span>Fecha</span><span>Monto</span><span>Estado</span></div>
                <div class="am-filas" aria-live="polite"></div>
              </section>
            </div>
          </main>
        </div>
      </div>`

    const filas = raiz.querySelector('.am-filas')
    const cuenta = raiz.querySelector('.am-cuenta')
    const pintar = () => {
      let base = pestana === 'revisar' ? d.porRevisar : d.ultimos
      if (pestana === 'ventas') base = base.filter((m) => m.tipo === 'ingreso')
      if (pestana === 'gastos') base = base.filter((m) => m.tipo === 'gasto')
      if (pestana === 'banco') base = base.filter((m) => m.tipo === 'transferencia')
      const q = consulta.trim().toLowerCase()
      if (q) base = base.filter((m) => `${m.persona} ${m.corto} ${m.detalle} ${m.monto} ${dinero(m.monto)}`.toLowerCase().includes(q))
      const vis = base.slice(0, 8)
      cuenta.textContent = base.length ? `Mostrando ${vis.length} de ${base.length}` : 'Sin resultados'
      filas.innerHTML = vis.length
        ? vis
            .map((m, i) => {
              const [cls, txt] = estado(m)
              const signo = m.tipo === 'ingreso' ? '+' : m.tipo === 'gasto' ? '−' : ''
              return `<article class="am-fila" style="--i:${i}">
                <div class="am-f-per">${avatar(m.persona, esc(m.iniciales))}<div><b>${esc(m.persona)}</b><small>${esc(m.detalle)}</small></div></div>
                <div class="am-f-cat"><span class="am-etq ${m.tipo}">${esc(m.corto)}</span></div>
                <div class="am-f-fecha">${fechaCorta(m.fecha)}</div>
                <div class="am-f-monto p-cifras ${m.tipo}">${signo}${dinero(m.monto)}</div>
                <div class="am-f-est"><span class="am-pill ${cls}"><i></i>${txt}</span></div>
              </article>`
            })
            .join('')
        : `<p class="am-vacio">No hay movimientos para mostrar.</p>`
    }
    pintar()

    const tabs = raiz.querySelectorAll('.am-tabs button')
    const elegir = (k) => {
      pestana = k
      tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === k)))
      pintar()
    }
    tabs.forEach((b) => b.addEventListener('click', () => elegir(b.dataset.tab)))

    raiz.querySelectorAll('[data-registrar]').forEach((b) => b.addEventListener('click', api.registrar))
    raiz.querySelector('[data-ver]').addEventListener('click', () => {
      elegir('ventas')
      raiz.querySelector('.am-tabla').scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    const fel = raiz.querySelector('[data-felicitar]')
    fel.addEventListener('click', () => {
      fel.classList.add('es-hecho')
      fel.querySelector('span').textContent = '¡Felicitado!'
    })

    const busca = raiz.querySelector('.am-busca input')
    busca.addEventListener('input', () => {
      consulta = busca.value
      pintar()
    })
    const bBusca = raiz.querySelector('.am-btn-busca')
    bBusca.addEventListener('click', () => {
      const abierto = raiz.classList.toggle('busca-abierta')
      bBusca.setAttribute('aria-expanded', String(abierto))
      if (abierto) busca.focus()
    })

    raiz.querySelectorAll('.am-ley').forEach((b) =>
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true'
        b.setAttribute('aria-pressed', String(on))
        raiz.querySelectorAll(`[data-serie="${b.dataset.serie}"]`).forEach((el) => {
          if (el !== b) el.classList.toggle('oculta', !on)
        })
      }),
    )

    const reloj = raiz.querySelector('.am-hora')
    const t = setInterval(() => (raiz.isConnected ? (reloj.textContent = hora()) : clearInterval(t)), 30000)
  },
}
