// Sala: ventana de vidrio flotando sobre una foto, con tarjetas que sobresalen por el borde (CRM "Leads").
import './p-sala.css'
import { cifra, icono, linea } from './piezas.js'
import { dinero, dineroConSigno, fechaCorta, porcentaje } from './datos.js'

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const TABS = [
  ['todos', 'Todos', () => true],
  ['ventas', 'Ventas', (m) => m.corto === 'Ventas'],
  ['gastos', 'Gastos', (m) => m.tipo === 'gasto'],
  ['banco', 'Banco', (m) => m.tipo === 'transferencia'],
  ['revisar', 'Por revisar', (m) => m.revisar && !m.anulado],
]
const NAV = [
  ['casa', 'Resumen'], ['campana', 'Bandeja'], ['lista', 'Movimientos'], ['barras', 'Ventas'], ['recibo', 'Gastos'],
  ['persona', 'Personas'], ['ok', 'Cierres'], ['calendario', 'Calendario'], ['grafico', 'Reportes'], ['banco', 'Banco'],
]

export default {
  id: 'sala',
  nombre: 'Sala',
  inspiracion: 'Leads CRM',
  render(raiz, d, api) {
    const maxMonto = Math.max(...d.ultimos.map((m) => m.monto), 1)
    const nombres = [...new Set(d.ultimos.map((m) => m.persona))]
    const tono = (n) => (nombres.indexOf(n) * 67 + 215) % 360
    const nRev = d.porRevisar.length
    const pildora = (f, texto) => {
      if (f === null || f === undefined) return `<span class="sa-pil">${texto}</span>`
      return `<span class="sa-pil ${f >= 0 ? 'sube' : 'baja'}">${f >= 0 ? '▲' : '▼'} ${porcentaje(f).replace('+', '')}</span>`
    }
    const semanas = d.ventasSemana.slice(-9)
    const maxSem = Math.max(...semanas.map((s) => s.total), 1)
    const totalSem = semanas[semanas.length - 1]?.total ?? 0
    const movido = d.totales.entro + d.totales.gasto

    const nav = NAV.map(([ic, t]) => `<a class="sa-nav-i${t === 'Movimientos' ? ' activo' : ''}" href="#" ${t === 'Movimientos' ? 'aria-current="page"' : ''}>${icono(ic)}<span>${t}</span>${t === 'Bandeja' ? `<em class="sa-ins">${nRev}</em>` : ''}</a>`).join('')

    raiz.innerHTML = `
      <div class="sa-fondo" aria-hidden="true"></div>
      <div class="sa-escena">
        <div class="sa-ventana p-entra" style="--i:0">
          <aside class="sa-lateral" id="sa-lateral">
            <div class="sa-espacio"><span class="sa-av sa-av-g">CB</span><div><b>Caja del Bar</b><small>Barrio Central</small></div></div>
            <nav class="sa-nav" aria-label="Secciones">${nav}</nav>
            <nav class="sa-nav sa-nav-pie"><a class="sa-nav-i" href="#">${icono('ajustes')}<span>Ajustes</span></a><a class="sa-nav-i" href="#">${icono('mensaje')}<span>Ayuda</span></a></nav>
          </aside>
          <header class="sa-barra-sup">
            <button type="button" class="sa-menu" aria-label="Abrir el menú" aria-expanded="false" aria-controls="sa-lateral">${icono('lista')}</button>
            <b>Caja del Bar</b><span class="sa-av">CB</span>
          </header>
          <div class="sa-principal">
            <div class="sa-cab">
              <div><h1>Movimientos</h1><p>Todo lo que entra y sale de la caja.</p></div>
              <button type="button" class="sa-registrar">${icono('mas')}<span>Registrar</span></button>
            </div>
            <div class="sa-fichas">
              <section class="sa-ficha p-entra" style="--i:1"><p>Entró</p><strong class="p-cifras">${cifra(d.totales.entro)}</strong>${pildora(d.deltas.entro, 'este periodo')}</section>
              <section class="sa-ficha p-entra" style="--i:2"><p>Se gastó</p><strong class="p-cifras">${cifra(d.totales.gasto)}</strong>${pildora(d.deltas.gasto, 'este periodo')}</section>
              <section class="sa-ficha p-entra" style="--i:3"><p>Resultado</p><strong class="p-cifras">${cifra(d.totales.resultado)}</strong>${pildora(d.deltas.resultado, 'este periodo')}</section>
              <section class="sa-ficha p-entra" style="--i:4"><p>Por revisar</p><strong class="p-cifras">${cifra(nRev, 'entero')}</strong><span class="sa-pil ${nRev ? 'aviso' : ''}">${nRev ? 'pendientes' : 'al día'}</span></section>
            </div>
            <aside class="sa-flota" aria-label="Resumen rápido">
              <section class="sa-fl sa-fl-1 p-flota p-viva" style="--i:0"><div class="sa-fl-t"><span>Ventas de la semana</span><b class="p-cifras">${dinero(totalSem)}</b></div>
                <div class="sa-cols">${semanas.map((s, i) => `<span style="--h:${Math.max(6, (s.total / maxSem) * 100).toFixed(0)}%;--k:${i}"></span>`).join('')}</div></section>
              <section class="sa-fl sa-fl-2 p-flota p-viva" style="--i:1"><div class="sa-fl-t"><span>Efectivo en caja</span></div><strong class="sa-fl-n p-cifras">${cifra(d.caja.efectivo)}</strong><small>Para dar vueltos y empezar el día</small></section>
              <section class="sa-fl sa-fl-3 p-flota p-viva" style="--i:2"><div class="sa-fl-t"><span>Movimientos del periodo</span></div><strong class="sa-fl-n p-cifras">${cifra(movido)}</strong><small>entre lo que entró y salió</small>
                <div class="sa-area">${linea(d.saldoDiario.map((x) => x.saldo), { color: 'var(--sa-azul)', alto: 70, grosor: 2 })}</div></section>
            </aside>
            <div class="sa-barra-tabs">
              <div class="sa-tabs" role="tablist">${TABS.map(([id, t]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === 'todos'}">${t}${id === 'revisar' ? `<i>${nRev}</i>` : ''}</button>`).join('')}</div>
              <button type="button" class="sa-orden">Ordenar: Recientes ${icono('abajo')}</button>
            </div>
            <div class="sa-tabla" role="table" aria-label="Movimientos">
              <div class="sa-fila sa-cabeza" role="row"><span>Persona</span><span>Categoría</span><span>Fecha</span><span>Peso</span><span class="der">Monto</span><span>Estado</span><span></span></div>
              <div class="sa-cuerpo" role="rowgroup"></div>
            </div>
          </div>
        </div>
      </div>`

    const cuerpo = raiz.querySelector('.sa-cuerpo')
    const pintar = (id, animar) => {
      const f = TABS.find((t) => t[0] === id)[2]
      const lista = d.ultimos.filter(f)
      cuerpo.classList.remove('cambia')
      void cuerpo.offsetWidth
      if (animar) cuerpo.classList.add('cambia')
      cuerpo.innerHTML = lista.length
        ? lista.map((m, i) => {
            const entra = m.tipo === 'ingreso'
            const color = entra ? 'azul' : m.tipo === 'gasto' ? 'naranja' : 'violeta'
            const estado = m.anulado ? ['anulado', 'Anulado'] : m.revisar ? ['revisar', 'Por revisar'] : ['ok', 'OK']
            const signo = m.tipo === 'transferencia' ? dinero(m.monto) : entra ? dineroConSigno(m.monto) : dinero(-m.monto)
            return `<article class="sa-fila p-fila" role="row" style="--i:${i}">
              <div class="sa-pers"><span class="sa-av" style="--h:${tono(m.persona)}">${esc(m.iniciales)}</span><div><b>${esc(m.persona)}</b><small>registró</small></div></div>
              <div class="sa-cat"><i class="${color}"></i><span>${esc(m.corto)}</span><time>${fechaCorta(m.fecha)}</time></div>
              <div class="sa-fecha">${fechaCorta(m.fecha)}</div>
              <div class="sa-peso"><span class="${color}" style="--w:${Math.max(6, (m.monto / maxMonto) * 100).toFixed(0)}%"></span></div>
              <div class="sa-monto der ${entra ? 'entra' : ''}">${signo}</div>
              <span class="sa-estado ${estado[0]}">${estado[1]}</span>
              <button type="button" class="sa-ver" aria-expanded="false">Ver</button>
              <div class="sa-det">${esc(m.detalle || 'Sin detalle')}${m.nota ? ` · ${esc(m.nota)}` : ''}</div>
            </article>`
          }).join('')
        : '<p class="sa-vacio">No hay movimientos aquí.</p>'
    }
    pintar('todos', false)

    raiz.querySelector('.sa-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]')
      if (!b) return
      raiz.querySelectorAll('.sa-tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)))
      pintar(b.dataset.tab, true)
    })
    cuerpo.addEventListener('click', (e) => {
      const b = e.target.closest('.sa-ver')
      if (!b) return
      const fila = b.closest('.sa-fila')
      const abierta = fila.classList.toggle('abierta')
      b.setAttribute('aria-expanded', String(abierta))
      b.textContent = abierta ? 'Cerrar' : 'Ver'
    })
    const menu = raiz.querySelector('.sa-menu')
    menu.addEventListener('click', () => {
      const v = raiz.querySelector('.sa-ventana')
      const ab = v.classList.toggle('menu-abierto')
      menu.setAttribute('aria-expanded', String(ab))
    })
    raiz.querySelector('.sa-registrar').addEventListener('click', api.registrar)
    raiz.querySelector('.sa-orden').addEventListener('click', (e) => {
      cuerpo.classList.toggle('inverso')
      e.currentTarget.firstChild.textContent = cuerpo.classList.contains('inverso') ? 'Ordenar: Antiguos ' : 'Ordenar: Recientes '
    })
  },
}
