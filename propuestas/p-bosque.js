// Propuesta "Bosque" (inspiración: Silvae): ventana de esquinas redondas con un mapa aéreo de bosque al fondo,
// pines de vidrio sobre el mapa, riel de íconos, panel de resumen a la derecha y tarjetas abajo.
import './p-bosque.css'
import { cifra, columnas, anillo, icono } from './piezas.js'
import { dinero, dineroConSigno, dineroCorto, fechaCorta } from './datos.js'

/* ---------- Mapa aéreo dibujado (semilla fija: siempre el mismo terreno) ---------- */
function azar(semilla) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dibujarMapa(canvas, claro) {
  const W = 1280
  const H = 820
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')
  const R = azar(20261128)
  const entre = (a, b) => a + (b - a) * R()
  // Paleta según el modo: oscuro (como Silvae) o salvia pálido.
  const P = claro
    ? { base: '#a9bf93', hMin: 92, hMax: 135, s: [22, 34], l: [38, 54], suelo: '#bccfa6', prado: [214, 226, 170], roca: [206, 208, 190], tierra: ['#b79d73', '#d6c08f'], parcela: '#c9d9ae', linea: 'rgba(255,255,240,.7)' }
    : { base: '#1b2c18', hMin: 88, hMax: 145, s: [28, 52], l: [13, 32], suelo: '#22361d', prado: [96, 112, 56], roca: [92, 98, 86], tierra: ['#6b563a', '#9b835a'], parcela: '#27401f', linea: 'rgba(225,240,190,.5)' }

  c.fillStyle = P.base
  c.fillRect(0, 0, W, H)
  // Manchas grandes de suelo para dar profundidad.
  for (let i = 0; i < 520; i++) {
    c.globalAlpha = entre(0.12, 0.3)
    c.fillStyle = `hsl(${entre(P.hMin, P.hMax)} ${entre(P.s[0], P.s[1])}% ${entre(P.l[0] - 2, P.l[1])}%)`
    c.beginPath()
    c.arc(entre(0, W), entre(0, H), entre(20, 80), 0, 7)
    c.fill()
  }
  c.globalAlpha = 1

  // Claros (prados y un pedazo de roca desnuda).
  const claros = [
    { x: 330, y: 250, rx: 150, ry: 85, a: -0.35, col: P.prado },
    { x: 960, y: 560, rx: 190, ry: 100, a: 0.3, col: P.prado },
    { x: 620, y: 330, rx: 120, ry: 70, a: 0.5, col: P.roca },
    { x: 150, y: 640, rx: 90, ry: 55, a: 0.2, col: P.prado },
    { x: 1130, y: 190, rx: 100, ry: 60, a: -0.5, col: P.prado },
  ]
  const enClaro = (x, y) =>
    claros.some((k) => {
      const dx = x - k.x
      const dy = y - k.y
      const u = dx * Math.cos(-k.a) - dy * Math.sin(-k.a)
      const v = dx * Math.sin(-k.a) + dy * Math.cos(-k.a)
      return (u / k.rx) ** 2 + (v / k.ry) ** 2 < 0.8
    })
  for (const k of claros) {
    c.save()
    c.translate(k.x, k.y)
    c.rotate(k.a)
    c.scale(1, k.ry / k.rx)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, k.rx)
    const [r, gg, b] = k.col
    g.addColorStop(0, `rgba(${r},${gg},${b},.95)`)
    g.addColorStop(0.7, `rgba(${r},${gg},${b},.8)`)
    g.addColorStop(1, `rgba(${r},${gg},${b},0)`)
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, k.rx, 0, 7)
    c.fill()
    c.restore()
    // Hierba salpicada dentro del claro.
    for (let i = 0; i < 160; i++) {
      const t = entre(0, 6.28)
      const rr = Math.sqrt(R())
      const px = k.x + Math.cos(t) * rr * k.rx * 0.8 * Math.cos(k.a) - Math.sin(t) * rr * k.ry * 0.8 * Math.sin(k.a)
      const py = k.y + Math.cos(t) * rr * k.rx * 0.8 * Math.sin(k.a) + Math.sin(t) * rr * k.ry * 0.8 * Math.cos(k.a)
      c.fillStyle = `rgba(${r + entre(-18, 18)},${gg + entre(-14, 14)},${b + entre(-14, 14)},.35)`
      c.beginPath()
      c.arc(px, py, entre(2, 6), 0, 7)
      c.fill()
    }
  }

  // Parcelas con borde fino y plantación en filas.
  const parcelas = [
    { x: 250, y: 530, w: 230, h: 130, a: -0.12 },
    { x: 900, y: 330, w: 190, h: 120, a: 0.18 },
    { x: 640, y: 690, w: 170, h: 90, a: 0.05 },
  ]
  const enParcela = (x, y, pad = 0) =>
    parcelas.some((p) => {
      const dx = x - p.x
      const dy = y - p.y
      const u = dx * Math.cos(-p.a) - dy * Math.sin(-p.a)
      const v = dx * Math.sin(-p.a) + dy * Math.cos(-p.a)
      return Math.abs(u) < p.w / 2 + pad && Math.abs(v) < p.h / 2 + pad
    })
  for (const p of parcelas) {
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.a)
    c.fillStyle = P.parcela
    c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
    for (let u = -p.w / 2 + 6; u < p.w / 2 - 3; u += 11) {
      for (let v = -p.h / 2 + 6; v < p.h / 2 - 3; v += 11) {
        const g = c.createRadialGradient(u - 1, v - 1.5, 0.5, u, v, 5)
        g.addColorStop(0, `hsl(${entre(P.hMin, P.hMax)} ${P.s[1]}% ${P.l[1] + (claro ? 4 : 8)}%)`)
        g.addColorStop(1, `hsl(${entre(P.hMin, P.hMax)} ${P.s[0]}% ${P.l[0] + (claro ? 4 : 0)}%)`)
        c.fillStyle = g
        c.beginPath()
        c.arc(u, v, 4.4, 0, 7)
        c.fill()
      }
    }
    c.strokeStyle = P.linea
    c.lineWidth = 1.2
    c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h)
    c.restore()
  }

  // Camino de tierra curvo (Bézier) y puntos para que los árboles lo respeten.
  const tramos = [
    [[-40, 520], [260, 430], [300, 770], [600, 650]],
    [[600, 650], [900, 540], [720, 260], [1000, 210]],
    [[1000, 210], [1150, 160], [1250, 170], [1340, 110]],
  ]
  const camino = []
  for (const [a, b, cc, e] of tramos) {
    for (let t = 0; t <= 1; t += 0.01) {
      const m = 1 - t
      camino.push([
        m ** 3 * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * cc[0] + t ** 3 * e[0],
        m ** 3 * a[1] + 3 * m * m * t * b[1] + 3 * m * m * t * 0 + 3 * m * t * t * cc[1] + t ** 3 * e[1],
      ])
    }
  }
  const trazarCamino = () => {
    c.beginPath()
    c.moveTo(...tramos[0][0])
    for (const [, b, cc, e] of tramos) c.bezierCurveTo(b[0], b[1], cc[0], cc[1], e[0], e[1])
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  trazarCamino()
  c.strokeStyle = claro ? 'rgba(90,110,60,.35)' : 'rgba(0,0,0,.4)'
  c.lineWidth = 34
  c.stroke()
  trazarCamino()
  c.strokeStyle = P.tierra[0]
  c.lineWidth = 24
  c.stroke()
  trazarCamino()
  c.strokeStyle = P.tierra[1]
  c.globalAlpha = 0.8
  c.lineWidth = 12
  c.stroke()
  c.globalAlpha = 1
  const lejosDelCamino = (x, y, d) => {
    for (let i = 0; i < camino.length; i += 2) {
      const dx = camino[i][0] - x
      const dy = camino[i][1] - y
      if (dx * dx + dy * dy < d * d) return false
    }
    return true
  }

  // Copas de árboles (de arriba a abajo para que se solapen con naturalidad).
  const arboles = []
  for (let i = 0; i < 15500; i++) {
    const x = entre(-10, W + 10)
    const y = entre(-10, H + 10)
    const r = entre(4, 10.5)
    if (enParcela(x, y, r)) continue
    if (enClaro(x, y) && R() < 0.93) continue
    if (!lejosDelCamino(x, y, 14 + r * 0.45)) continue
    arboles.push([x, y, r, entre(P.hMin, P.hMax), entre(P.s[0], P.s[1]), entre(P.l[0], P.l[1])])
  }
  arboles.sort((a, b) => a[1] - b[1])
  for (const [x, y, r, h, s, l] of arboles) {
    c.fillStyle = claro ? 'rgba(40,70,30,.22)' : 'rgba(0,0,0,.28)'
    c.beginPath()
    c.arc(x + 1.6, y + 2.2, r * 0.95, 0, 7)
    c.fill()
    const g = c.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.1, x, y, r)
    g.addColorStop(0, `hsl(${h} ${s}% ${l + (claro ? 8 : 7)}%)`)
    g.addColorStop(0.65, `hsl(${h} ${s}% ${l}%)`)
    g.addColorStop(1, `hsl(${h} ${s}% ${l - (claro ? 8 : 5)}%)`)
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fill()
    if (R() < 0.45) {
      c.fillStyle = `hsla(${h + 6} ${s}% ${l + (claro ? 16 : 15)}%,.5)`
      c.beginPath()
      c.arc(x - r * 0.28, y - r * 0.3, r * 0.34, 0, 7)
      c.fill()
    }
  }
}

/* ---------- Piezas del diseño ---------- */
const avatar = (txt, clase = '') => `<span class="bo-avatar ${clase}" aria-hidden="true">${txt}</span>`
const abrevia = (txt, n = 26) => (txt.length > n ? `${txt.slice(0, n - 1)}…` : txt)

function repartoArcos(d) {
  const top = d.porCategoria.slice(0, 4)
  const max = Math.max(...top.map((c) => c.parte), 0.01)
  const radios = [52, 43, 34, 25]
  const colores = ['var(--bo-a1)', 'var(--bo-a2)', 'var(--bo-a3)', 'var(--bo-a4)']
  const arcos = top
    .map((cat, i) => {
      const circ = 2 * Math.PI * radios[i]
      const largo = (cat.parte / max) * 0.78 * circ
      return `<circle cx="60" cy="60" r="${radios[i]}" fill="none" stroke="var(--bo-pista)" stroke-width="6.5" stroke-dasharray="${(0.78 * circ).toFixed(1)} ${circ.toFixed(1)}" stroke-linecap="round"/>
      <circle class="p-barrido" style="--i:${i};--largo:${largo.toFixed(1)}" cx="60" cy="60" r="${radios[i]}" fill="none" stroke="${colores[i]}" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="${largo.toFixed(1)} ${circ.toFixed(1)}"/>`
    })
    .join('')
  const leyenda = top
    .map((cat, i) => `<li><i style="background:${colores[i]}"></i><span>${cat.corto}</span><b>${Math.round(cat.parte * 100)}%</b></li>`)
    .join('')
  return `<div class="bo-arcos"><svg class="p-svg p-giro" viewBox="0 0 120 120" aria-hidden="true">${arcos}</svg>
      <div class="bo-arcos-centro p-cifras">${cifra(d.totales.gasto, 'corto')}<small>gastado</small></div></div>
    <ul class="bo-leyenda">${leyenda}</ul>`
}

function grafSemanas(d, n) {
  const datos = d.ventasSemana.slice(-n)
  const vals = datos.map((s) => s.total)
  const max = Math.max(...vals, 1)
  const mejor = vals.indexOf(Math.max(...vals))
  return `<div class="bo-eje"><span>${dineroCorto(max)}</span><span>${dineroCorto(max / 2)}</span><span>$0</span></div>
    <div class="bo-cols">${columnas(vals, { color: 'var(--bo-col)', colorDestacado: 'var(--bo-lima-g)', destacado: mejor, alto: 100, radio: 3, separacion: 0.3 })}
      <div class="bo-cols-pie"><span>${fechaCorta(datos[0].semana)}</span><span class="mejor">Mejor: ${dinero(vals[mejor])}</span><span>${fechaCorta(datos[datos.length - 1].semana)}</span></div></div>`
}

export default {
  id: 'bosque',
  nombre: 'Bosque',
  inspiracion: 'Silvae',
  render(raiz, d, api) {
    const claro = api.modo === 'claro'
    const venta = d.ultimos.find((m) => m.tipo === 'ingreso' && !m.anulado) ?? d.ultimos[0]
    const gasto = d.ultimos.find((m) => m.tipo === 'gasto' && !m.anulado) ?? d.ultimos[0]
    const cierre = d.cierres.lista[0]
    const cuadro = cierre ? cierre.diferencia === 0 : true
    const pctCierres = d.cierres.total ? d.cierres.cuadraron / d.cierres.total : 0
    const alBanco = d.caja.paraTransferir
    const listoBanco = alBanco > 0
    const encargada = (cierre && cierre.persona) || d.vendedores[0]?.nombre || 'Anahí'
    // La barra es el efectivo de la caja en 8 partes: el fondo (se queda) y lo que va al banco.
    const efectivo = Math.max(0, d.caja.efectivo)
    const fondo = d.caja.fondo
    const partesFondo = efectivo >= fondo ? Math.max(1, Math.round((fondo / Math.max(efectivo, 1)) * 8)) : Math.round((efectivo / fondo) * 8)
    const partesBanco = efectivo >= fondo && alBanco > 0 ? 8 - partesFondo : 0
    const segmentos = Array.from({ length: 8 }, (_, i) => `<i class="${i < partesFondo ? 'fondo' : i < partesFondo + partesBanco ? 'lleno' : ''}" style="--i:${i}"></i>`).join('')
    const leyendaBarra =
      efectivo >= fondo
        ? `${dinero(fondo)} se quedan de fondo · ${dinero(alBanco)} van al banco`
        : `Faltan ${dinero(fondo - efectivo)} para completar el fondo de ${dinero(fondo)}`
    const registros = d.ultimos
      .filter((m) => !m.anulado)
      .slice(0, 4)
      .map(
        (m, i) => `<li class="bo-reg"><span class="bo-avatar ${i === 0 ? 'lima' : ''}" aria-hidden="true">${m.iniciales}</span>
          <div><b>${m.persona}</b><small>${m.corto}${m.detalle ? ` · ${abrevia(m.detalle, 22)}` : ''}</small></div>
          <div class="der"><b class="${m.tipo === 'gasto' ? 'neg' : ''}">${m.tipo === 'gasto' ? dinero(-Math.abs(m.monto)) : dinero(m.monto)}</b><small>${fechaCorta(m.fecha)}</small></div></li>`,
      )
      .join('')

    raiz.innerHTML = `
      <div class="bo-marca" aria-hidden="true">BOSQUE</div>
      <div class="bo-ventana">
        <div class="bo-mapa" aria-hidden="true"><canvas></canvas><div class="bo-velo"></div></div>

        <header class="bo-top p-entra" style="--i:0">
          <div class="bo-logo"><span class="bo-logo-i">${icono('hoja')}</span><b>Bosque<em>.</em></b></div>
          <label class="bo-buscar">${icono('buscar')}<input type="search" placeholder="Buscar ventas, facturas, personas…" aria-label="Buscar"></label>
          <div class="bo-top-der">
            <button type="button" class="bo-icono max-sm" aria-label="Avisos">${icono('campana')}<i class="bo-punto-aviso"></i></button>
            <button type="button" class="bo-icono max-sm" aria-label="Mensajes">${icono('mensaje')}</button>
            <button type="button" class="bo-lima bo-reg-top" data-reg>${icono('mas')}<span>Registrar</span></button>
            <div class="bo-yo">${avatar(encargada.slice(0, 2).toUpperCase())}<span><b>${encargada}</b><small>Encargada</small></span></div>
          </div>
        </header>

        <nav class="bo-riel p-entra" style="--i:2" aria-label="Secciones">
          <button type="button" class="on" aria-label="Inicio" data-ir=".bo-ventana">${icono('casa')}</button>
          <button type="button" aria-label="Mapa de hoy" data-ir=".bo-escena">${icono('mapa')}</button>
          <button type="button" aria-label="Gastos" data-ir=".bo-reparto">${icono('billetera')}</button>
          <button type="button" aria-label="Ventas" data-ir=".bo-ventas">${icono('barras')}</button>
          <button type="button" class="ocultar-cel" aria-label="Facturas" data-ir=".bo-registros">${icono('recibo')}</button>
          <button type="button" class="ocultar-cel" aria-label="Mensajes">${icono('mensaje')}</button>
          <button type="button" class="ocultar-cel" aria-label="Ajustes">${icono('ajustes')}</button>
          <button type="button" class="bo-lima bo-reg-riel" data-reg>${icono('mas')}<span>Registrar</span></button>
        </nav>

        <div class="bo-escena">
          <button type="button" class="bo-pin p-entra p-flota" style="--i:3;--x:22%;--y:27%;--mx:30%;--my:36%">
            <i class="bo-pt" style="--c:#9be15d"></i><b>Venta</b><span>· ${dinero(venta.monto)} · ${venta.persona}</span></button>
          <button type="button" class="bo-pin p-entra p-flota" style="--i:5;--x:57%;--y:22%;--mx:70%;--my:47%">
            <i class="bo-pt" style="--c:#f4b860"></i><b>${gasto.corto}</b><span>· ${dinero(-Math.abs(gasto.monto))}</span></button>
          <button type="button" class="bo-pin on p-entra p-flota p-pulso" style="--i:4;--x:38%;--y:42%;--mx:34%;--my:59%">
            <i class="bo-pt"></i><b>Caja</b><span>· ${dinero(d.caja.efectivo)}</span></button>
          <button type="button" class="bo-pin p-entra p-flota" style="--i:7;--x:53%;--y:53%;--mx:70%;--my:72%">
            <i class="bo-pt" style="--c:${cuadro ? '#9be15d' : '#ff9a7a'}"></i><b>Cierre</b><span>· ${cuadro ? 'Cuadró' : `Dif. ${dinero(cierre.diferencia)}`}</span></button>
          <button type="button" class="bo-pin p-entra p-flota" style="--i:6;--x:27%;--y:55%;--mx:32%;--my:82%">
            <i class="bo-pt" style="--c:#7fd6e6"></i><b>Por revisar</b><span>· ${d.porRevisar.length}</span></button>
          <div class="bo-capas p-entra" style="--i:8"><button type="button" class="on">Hoy</button><button type="button">Ventas</button><button type="button">Gastos</button><button type="button">Cierres</button></div>
          <button type="button" class="bo-redondo p-entra" style="--i:9" data-reg aria-label="Registrar un movimiento">${icono('mas')}</button>
        </div>

        <div class="bo-hoja">
          <div class="bo-asa" aria-hidden="true"></div>
          <div class="bo-derecha">
            <section class="bo-vidrio bo-resumen p-entra" style="--i:3">
              <header><h2>Resumen de la caja</h2><span class="bo-selec">${d.rango.texto.replace('Del ', '')}</span></header>
              <div class="bo-fichas">
                <div class="bo-ficha p-viva"><span>Efectivo en caja</span><strong class="p-cifras">${cifra(d.caja.efectivo)}</strong><em class="bo-pild">${listoBanco ? 'Listo para el banco' : 'En el fondo'}</em></div>
                <div class="bo-ficha p-viva"><span>Para transferir</span><strong class="p-cifras">${cifra(alBanco)}</strong><em class="bo-pild suave">${listoBanco ? 'Al banco' : 'Nada pendiente'}</em></div>
                <div class="bo-ficha p-viva"><span>Ventas de hoy</span><strong class="p-cifras">${cifra(d.hoyResumen.ventas)}</strong><em class="bo-pild suave">${d.hoyResumen.movimientos} registros</em></div>
                <div class="bo-ficha anillo p-viva"><div><span>Cierres que cuadraron</span><small>${d.cierres.cuadraron} de ${d.cierres.total}</small></div>
                  <div class="bo-anillo">${anillo(pctCierres, { color: 'var(--bo-lima-g)', fondo: 'var(--bo-pista)', grosor: 10 })}<b class="p-cifras">${cifra(Math.round(pctCierres * 100), 'porcentaje')}</b></div></div>
              </div>
            </section>
            <section class="bo-vidrio bo-siguiente p-entra" style="--i:4">
              <span class="bo-mini">Siguiente paso</span>
              <h3>${listoBanco ? `Llevar ${dinero(alBanco)} al banco` : 'Todo al día en caja'}</h3>
              <div class="bo-persona">${avatar(encargada.slice(0, 2).toUpperCase(), 'lima')}<div><b>${encargada}</b><small>Hace el cierre de hoy</small></div><span class="bo-flecha">${icono('arriba')}</span></div>
              <div class="bo-segmentos" role="img" aria-label="${leyendaBarra}">${segmentos}</div>
              <small class="bo-mini">${leyendaBarra}</small>
            </section>
            <section class="bo-vidrio bo-registros p-entra" style="--i:5">
              <header><h2>Últimos registros</h2><span class="bo-mini">${d.porRevisar.length} por revisar</span></header>
              <ul>${registros}</ul>
            </section>
          </div>

          <div class="bo-tarjetas">
            <section class="bo-vidrio bo-reparto p-entra p-viva" style="--i:6">
              <header><div><h2>Reparto de gastos</h2><small>Por categoría</small></div></header>
              <div class="bo-reparto-cuerpo">${repartoArcos(d)}</div>
            </section>
            <section class="bo-vidrio bo-ventas p-entra p-viva" style="--i:7">
              <header><div><h2>Ventas por semana</h2><small>Lo vendido cada semana</small></div>
                <button type="button" class="bo-selec" data-semanas>Últimas <b>12</b> semanas ${icono('derecha')}</button></header>
              <div class="bo-graf">${grafSemanas(d, 12)}</div>
            </section>
          </div>
        </div>
      </div>`

    // Mapa aéreo (se dibuja después del primer pintado para no frenar la entrada).
    const canvas = raiz.querySelector('.bo-mapa canvas')
    requestAnimationFrame(() => {
      dibujarMapa(canvas, claro)
      canvas.classList.add('listo')
    })

    raiz.querySelectorAll('[data-reg]').forEach((b) => b.addEventListener('click', api.registrar))

    // El riel lleva a cada parte.
    raiz.querySelectorAll('.bo-riel [data-ir]').forEach((b) =>
      b.addEventListener('click', () => {
        raiz.querySelectorAll('.bo-riel .on').forEach((x) => x.classList.remove('on'))
        b.classList.add('on')
        if (window.matchMedia('(max-width: 899px)').matches) raiz.querySelector(b.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }),
    )
    raiz.querySelectorAll('.bo-capas button').forEach((b) =>
      b.addEventListener('click', () => {
        raiz.querySelectorAll('.bo-capas .on').forEach((x) => x.classList.remove('on'))
        b.classList.add('on')
      }),
    )
    // Selector "Últimas N semanas".
    const opciones = [12, 8, 6]
    let k = 0
    const sel = raiz.querySelector('[data-semanas]')
    sel.addEventListener('click', () => {
      k = (k + 1) % opciones.length
      const n = Math.min(opciones[k], d.ventasSemana.length)
      sel.querySelector('b').textContent = opciones[k]
      raiz.querySelector('.bo-graf').innerHTML = grafSemanas(d, n)
    })
  },
}
