// Propuesta "Hogar": recrea el panel de casa inteligente "My House" con los datos del bar.
import './p-hogar.css'
import { anillo, cifra, icono } from './piezas.js'
import { dinero, fechaCorta, fechaLarga } from './datos.js'

const MIC = '<svg class="p-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'
const PLAY = '<svg class="p-icono" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>'
const PAUSA = '<svg class="p-icono" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>'

const interruptor = (id, activo, etiqueta) =>
  `<button type="button" class="ho-sw" role="switch" aria-checked="${activo}" data-sw="${id}" aria-label="${etiqueta}"><span class="ho-sw-pista"><span class="ho-sw-bola"></span></span></button>`

export default {
  id: 'hogar',
  nombre: 'Hogar',
  inspiracion: 'My House',
  render(raiz, d, api) {
    const movs = d.ultimos.filter((m) => !m.anulado)
    const semanas = d.ventasSemana
    const semanaActual = semanas[semanas.length - 1]?.total ?? 0
    const mejor = Math.max(...semanas.map((s) => s.total), 1)
    const fraccion = Math.min(1, semanaActual / mejor)
    const gastoTop = d.porCategoria[0]
    const porBanco = d.caja.paraTransferir
    const periodos = {
      hoy: { valor: d.hoyResumen.ventas, texto: 'Vendido hoy' },
      semana: { valor: semanaActual, texto: 'Vendido esta semana' },
      mes: { valor: d.ventasResumen.total, texto: `Vendido en el periodo · ${d.rango.texto}` },
    }
    const tope = 150
    const pasa = d.caja.efectivo > tope

    raiz.innerHTML = `
    <div class="ho-ventana">
      <div class="ho-navegador p-entra" style="--i:0" aria-hidden="true">
        <div class="ho-nav-grupo"><span class="ho-nav-b">${icono('lista')}</span><span class="ho-nav-b">${icono('izquierda')}</span><span class="ho-nav-b">${icono('derecha')}</span></div>
        <div class="ho-direccion"><span class="ho-dir-aa">Aa</span><span class="ho-dir-txt"><i></i>cajadelbar.app/resumen</span><span class="ho-nav-b ho-dir-r">${icono('reloj')}</span></div>
        <div class="ho-nav-grupo"><span class="ho-nav-b">${icono('exportar')}</span><span class="ho-nav-b">${icono('mas')}</span><span class="ho-nav-b">${icono('sol')}</span></div>
      </div>

      <div class="ho-cuerpo">
        <nav class="ho-dock p-entra" style="--i:1" aria-label="Secciones">
          <button type="button" class="ho-dock-b" data-tab="resumen" aria-label="Resumen">${icono('casa')}</button>
          <button type="button" class="ho-dock-b" data-tab="ventas" aria-label="Ventas">${icono('grafico')}</button>
          <button type="button" class="ho-dock-b" data-tab="gastos" aria-label="Gastos">${icono('billetera')}</button>
          <button type="button" class="ho-dock-b" data-tab="banco" aria-label="Banco">${icono('banco')}</button>
          <div class="ho-dock-capsula">
            <span class="ho-dock-b ho-dock-b-s">${icono('campana')}</span>
            <span class="ho-dock-b ho-dock-b-s">${icono('ajustes')}</span>
            <span class="ho-dock-b ho-dock-b-s">${icono('abajo')}</span>
          </div>
        </nav>

        <div class="ho-principal">
          <header class="ho-cabecera">
            <div class="ho-casa p-entra" style="--i:1">
              <span class="ho-foto" aria-hidden="true"></span>
              <span class="ho-casa-txt"><strong>Caja del Bar</strong><small>Barrio Central</small></span>
            </div>
            <form class="ho-buscar p-entra" style="--i:2" role="search">
              <span class="ho-buscar-i">${icono('buscar')}</span>
              <input type="text" placeholder="Pregúntale a la caja…" aria-label="Pregúntale a la caja" autocomplete="off" enterkeyhint="search">
              <button type="button" class="ho-mic" aria-label="Hablar">${MIC}</button>
              <p class="ho-resp" role="status" hidden></p>
            </form>
            <div class="ho-estado p-entra" style="--i:3"><span class="ho-punto"></span>${cifra(d.hoyResumen.ventas, 'signo')} hoy</div>
            <div class="ho-hola p-entra" style="--i:3"><span>Hola, <strong>Viviana</strong></span><span class="ho-avatar" aria-hidden="true">V</span></div>
          </header>

          <section class="ho-rejilla" aria-label="Baldosas">
            <article class="ho-t ho-efectivo p-entra p-viva" style="--i:2" data-sec="resumen ventas banco">
              <div class="ho-t-tit"><div><h2>Efectivo en caja</h2><p class="ho-aviso">Avisarme si pasa de ${dinero(tope).replace('.00', '')}</p></div>${interruptor('aviso', true, 'Avisarme si el efectivo pasa de $150')}</div>
              <div class="ho-crema-fila">
                <div class="ho-crema">
                  <div class="ho-crema-cifra p-cifras">${cifra(d.caja.efectivo)}</div>
                  <p class="ho-crema-linea"><b class="p-cifras" data-per-valor>${dinero(periodos.hoy.valor)}</b><span data-per-texto>${periodos.hoy.texto}</span></p>
                  <p class="ho-crema-nota ${pasa ? 'es-aviso' : ''}" data-nota>${pasa ? `Sobran ${dinero(d.caja.efectivo - tope)}: van al banco` : 'Dentro del tope'}</p>
                  <span class="ho-crema-ico">${icono('billetera')}</span>
                </div>
                <div class="ho-opciones" role="radiogroup" aria-label="Periodo">
                  <button type="button" role="radio" aria-checked="true" data-per="hoy"><i></i>Hoy</button>
                  <button type="button" role="radio" aria-checked="false" data-per="semana"><i></i>Semana</button>
                  <button type="button" role="radio" aria-checked="false" data-per="mes"><i></i>Mes</button>
                </div>
              </div>
            </article>

            <article class="ho-t ho-repro p-entra p-viva" style="--i:3" data-sec="resumen ventas gastos">
              <div class="ho-portada" data-portada>${icono('entra')}<span class="ho-ondas"></span></div>
              <div class="ho-repro-info">
                <p class="ho-etiqueta"><span class="ho-punto"></span>ÚLTIMO REGISTRO</p>
                <h2 class="ho-repro-tit" data-titulo></h2>
                <p class="ho-repro-sub" data-sub></p>
                <div class="ho-ctrl">
                  <button type="button" class="ho-c" data-ant aria-label="Registro anterior">${icono('izquierda')}</button>
                  <button type="button" class="ho-c ho-c-play" data-play aria-label="Reproducir registros">${PLAY}</button>
                  <button type="button" class="ho-c" data-sig aria-label="Registro siguiente">${icono('derecha')}</button>
                </div>
                <div class="ho-prog"><span class="p-cifras" data-pos></span><div class="ho-barra" role="progressbar" aria-label="Registro"><i data-barra></i></div><span class="p-cifras" data-total>${movs.length}</span></div>
              </div>
            </article>

            <article class="ho-t ho-verde p-entra p-viva" style="--i:4" data-sec="resumen ventas">
              <div class="ho-t-tit"><h2>Ventas de la semana</h2>${interruptor('meta', true, 'Seguir la meta de ventas')}</div>
              <div class="ho-anillo-fila">
                <div class="ho-anillo" data-anillo>${anillo(fraccion, { color: 'var(--ho-tinta-t)', fondo: 'rgba(0,0,0,.14)', grosor: 11 })}<span class="ho-anillo-n p-cifras">${cifra(fraccion * 100, 'porcentaje')}</span></div>
                <div class="ho-anillo-txt"><b class="p-cifras">${dinero(semanaActual)}</b><span>${fraccion >= 1 ? '¡Su mejor semana!' : `Meta ${dinero(mejor)}`}</span></div>
              </div>
            </article>

            <article class="ho-t ho-salmon p-entra p-viva" style="--i:5" data-sec="resumen gastos">
              <div class="ho-t-tit"><h2>Gastos</h2><span class="ho-mini-ico">${icono('recibo')}</span></div>
              <div class="ho-grande p-cifras">${cifra(d.totales.gasto, 'corto')}</div>
              <p class="ho-t-sub">Gastado en el periodo</p>
              <p class="ho-t-sub2">Lo que más: ${gastoTop.corto} ${dinero(gastoTop.total)}</p>
            </article>

            <article class="ho-t ho-hoy p-entra p-viva" style="--i:6" data-sec="resumen ventas gastos banco">
              <span class="ho-sol p-flota">${icono('sol')}</span>
              <div class="ho-hoy-txt">
                <div class="ho-hoy-cifra p-cifras">${cifra(d.hoyResumen.ventas)}<small>/ ${d.hoyResumen.movimientos} mov.</small></div>
                <p>Vendido hoy</p>
                <p class="ho-hoy-fecha">${fechaLarga(d.hoy)}</p>
              </div>
            </article>

            <article class="ho-t ho-peq ho-banco es-on p-entra p-viva" style="--i:7" data-sec="resumen banco" data-peq="banco">
              <div class="ho-peq-arriba"><span class="ho-onoff" data-onoff>On</span>${interruptor('banco', true, 'Recordar el banco')}</div>
              <h2>Banco</h2>
              <p><b class="p-cifras">${dinero(porBanco).replace('.00', '')}</b> por llevar</p>
            </article>

            <article class="ho-t ho-peq ho-cierres es-on p-entra p-viva" style="--i:8" data-sec="resumen banco" data-peq="cierres">
              <div class="ho-peq-arriba"><span class="ho-onoff" data-onoff>On</span>${interruptor('cierres', true, 'Vigilar los cierres')}</div>
              <h2>Cierres</h2>
              <p><b>${d.cierres.cuadraron} de ${d.cierres.total}</b> cuadraron</p>
            </article>

            <article class="ho-t ho-peq p-entra p-viva" style="--i:9" data-sec="resumen gastos banco" data-peq="revisar">
              <div class="ho-peq-arriba"><span class="ho-onoff" data-onoff>Off</span>${interruptor('revisar', false, 'Mostrar lo que hay por revisar')}</div>
              <h2>Por revisar</h2>
              <p><b>${d.porRevisar.length}</b> registros</p>
            </article>

            <article class="ho-t ho-peq ho-prom p-entra p-viva" style="--i:10" data-sec="resumen ventas" data-peq="prom">
              <div class="ho-peq-arriba"><span class="ho-onoff" data-onoff>Off</span>${interruptor('prom', false, 'Mostrar el promedio por día')}</div>
              <h2>Por día</h2>
              <p><b class="p-cifras">${dinero(d.ventasResumen.promedio)}</b> en promedio</p>
            </article>
          </section>
        </div>
      </div>
    </div>

      <div class="ho-flotante" style="--i:11">
        <nav class="ho-cuartos" aria-label="Qué ver">
          <span class="ho-indicador" aria-hidden="true"></span>
          <button type="button" data-tab="resumen">Resumen</button>
          <button type="button" data-tab="ventas">Ventas</button>
          <button type="button" data-tab="gastos">Gastos</button>
          <button type="button" data-tab="banco">Banco</button>
        </nav>
        <button type="button" class="ho-mas" aria-label="Registrar">${icono('mas')}</button>
      </div>`

    const $ = (s) => raiz.querySelector(s)
    const $$ = (s) => [...raiz.querySelectorAll(s)]
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // ----- Pestañas (píldora de abajo y dock): cambian qué baldosas se ven -----
    const moverIndicador = () => {
      const activo = $('.ho-cuartos button[aria-current="true"]')
      const ind = $('.ho-indicador')
      if (!activo || !ind) return
      ind.style.width = `${activo.offsetWidth}px`
      ind.style.transform = `translateX(${activo.offsetLeft}px)`
    }
    const irA = (tab, animar = true) => {
      $$('[data-tab]').forEach((b) => {
        const si = b.dataset.tab === tab
        if (si) b.setAttribute('aria-current', 'true')
        else b.removeAttribute('aria-current')
      })
      let n = 0
      $$('.ho-t').forEach((t) => {
        const ver = t.dataset.sec.split(' ').includes(tab)
        t.hidden = !ver
        if (ver && animar && !reducido) {
          t.classList.remove('p-entra')
          t.style.setProperty('--i', n++)
          void t.offsetWidth
          t.classList.add('p-entra')
        }
      })
      moverIndicador()
    }
    $$('[data-tab]').forEach((b) => b.addEventListener('click', () => irA(b.dataset.tab)))
    irA('resumen', false)
    requestAnimationFrame(moverIndicador)
    window.addEventListener('resize', moverIndicador)
    document.fonts?.ready?.then(moverIndicador)

    // ----- Efectivo: Hoy / Semana / Mes -----
    const valorEl = $('[data-per-valor]')
    const textoEl = $('[data-per-texto]')
    let ultimoValor = periodos.hoy.valor
    let relojPer = 0
    $$('[data-per]').forEach((b) =>
      b.addEventListener('click', () => {
        $$('[data-per]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
        const p = periodos[b.dataset.per]
        textoEl.textContent = p.texto
        textoEl.classList.remove('ho-cambia'); void textoEl.offsetWidth; textoEl.classList.add('ho-cambia')
        cancelAnimationFrame(relojPer)
        const desde = ultimoValor
        ultimoValor = p.valor
        if (reducido) { valorEl.textContent = dinero(p.valor); return }
        const t0 = performance.now()
        const paso = (t) => {
          const k = Math.min(1, (t - t0) / 520)
          valorEl.textContent = dinero(Math.round((desde + (p.valor - desde) * (1 - (1 - k) ** 3)) * 100) / 100)
          if (k < 1) relojPer = requestAnimationFrame(paso)
        }
        relojPer = requestAnimationFrame(paso)
      }),
    )

    // ----- Interruptores -----
    raiz.addEventListener('click', (e) => {
      const sw = e.target.closest('[role="switch"]')
      if (!sw) return
      const on = sw.getAttribute('aria-checked') !== 'true'
      sw.setAttribute('aria-checked', String(on))
      const id = sw.dataset.sw
      if (id === 'aviso') {
        const nota = $('[data-nota]')
        nota.textContent = on ? (pasa ? `Sobran ${dinero(d.caja.efectivo - tope)}: van al banco` : 'Dentro del tope') : 'Aviso apagado'
        nota.classList.toggle('es-aviso', on && pasa)
      } else if (id === 'meta') {
        $('[data-anillo]').classList.toggle('es-apagado', !on)
      } else {
        const t = sw.closest('.ho-peq')
        t.classList.toggle('es-on', on)
        t.querySelector('[data-onoff]').textContent = on ? 'On' : 'Off'
      }
    })

    // ----- Reproductor: recorre los últimos registros de verdad -----
    let i = 0
    let reloj = 0
    const portada = $('[data-portada]')
    const info = $('.ho-repro-info')
    const pintar = (dir = 1) => {
      const m = movs[i]
      if (!m) return
      const icon = m.tipo === 'ingreso' ? 'entra' : m.tipo === 'gasto' ? 'sale' : 'banco'
      const nombre = m.corto === 'Ventas' ? 'Venta' : m.corto
      portada.dataset.tipo = m.tipo
      portada.innerHTML = `${icono(icon)}<span class="ho-ondas"></span>`
      $('[data-titulo]').textContent = `${nombre} · ${dinero(m.monto)}`
      $('[data-sub]').textContent = `${m.persona} · ${m.fecha === d.hoy ? 'hoy' : fechaCorta(m.fecha)}${m.revisar ? ' · por revisar' : ''}`
      $('[data-pos]').textContent = i + 1
      $('[data-barra]').style.width = `${((i + 1) / movs.length) * 100}%`
      $('.ho-barra').setAttribute('aria-valuenow', String(Math.round(((i + 1) / movs.length) * 100)))
      if (!reducido) {
        info.style.setProperty('--dir', dir)
        info.classList.remove('ho-pasa'); void info.offsetWidth; info.classList.add('ho-pasa')
        portada.classList.remove('ho-giro'); void portada.offsetWidth; portada.classList.add('ho-giro')
      }
    }
    const ir = (n, dir) => { i = (n + movs.length) % movs.length; pintar(dir) }
    $('[data-sig]').addEventListener('click', () => ir(i + 1, 1))
    $('[data-ant]').addEventListener('click', () => ir(i - 1, -1))
    const btnPlay = $('[data-play]')
    const parar = () => { clearInterval(reloj); reloj = 0; btnPlay.innerHTML = PLAY; $('.ho-repro').classList.remove('es-sonando') }
    btnPlay.addEventListener('click', () => {
      if (reloj) return parar()
      btnPlay.innerHTML = PAUSA
      $('.ho-repro').classList.add('es-sonando')
      reloj = setInterval(() => {
        if (!raiz.isConnected) return parar()
        ir(i + 1, 1)
      }, 2600)
    })
    pintar()

    // ----- Buscador: respuestas sencillas -----
    const resp = $('.ho-resp')
    const campo = $('.ho-buscar input')
    $('.ho-buscar').addEventListener('submit', (e) => {
      e.preventDefault()
      const q = campo.value.toLowerCase()
      let t = `Hay ${dinero(d.caja.efectivo)} en la caja.`
      if (/venta|vend/.test(q)) t = `Hoy se vendió ${dinero(d.hoyResumen.ventas)} en ${d.hoyResumen.movimientos} movimientos.`
      else if (/gast|compra/.test(q)) t = `El gasto más grande es ${gastoTop.corto}: ${dinero(gastoTop.total)}.`
      else if (/banco|llevar|transfer/.test(q)) t = `Faltan ${dinero(porBanco)} por llevar al banco.`
      else if (/cierre|cuadr/.test(q)) t = `${d.cierres.cuadraron} de ${d.cierres.total} cierres cuadraron.`
      resp.textContent = t
      resp.hidden = false
      resp.classList.remove('ho-cambia'); void resp.offsetWidth; resp.classList.add('ho-cambia')
      clearTimeout(resp._t)
      resp._t = setTimeout(() => { resp.hidden = true }, 5000)
    })
    $('.ho-mic').addEventListener('click', () => {
      resp.textContent = 'Escribe tu pregunta, por ahora no escucho.'
      resp.hidden = false
      clearTimeout(resp._t)
      resp._t = setTimeout(() => { resp.hidden = true }, 3500)
    })

    $('.ho-mas').addEventListener('click', api.registrar)
  },
}
