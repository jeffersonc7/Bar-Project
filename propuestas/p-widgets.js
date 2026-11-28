// Propuesta "Widgets": la caja del bar como pantalla de inicio de un iPhone/iPad.
import './p-widgets.css'
import { anillo, cifra, columnas, icono, linea } from './piezas.js'
import { dinero, dineroConSigno, dineroCorto, porcentaje } from './datos.js'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function reloj() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guayaquil', hour: 'numeric', minute: '2-digit', hour12: false, weekday: 'short', day: 'numeric', month: 'numeric' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]),
  )
  const h = Number(p.hour) % 24
  return { hora: `${h % 12 || 12}:${p.minute}`, dia: Number(p.day), mes: Number(p.month) - 1, sem: p.weekday }
}
const SEM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

const relativo = (hoy, f) => {
  const n = Math.round((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${f}T00:00:00Z`)) / 864e5)
  return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} d`
}

const widget = (cls, i, titulo, ic, cuerpo, color) =>
  `<article class="wp-w ${cls} wp-entra" style="--i:${i};--ac:var(${color})">
    <header class="wp-t"><span class="wp-t-ic">${icono(ic)}</span><h2>${titulo}</h2></header>${cuerpo}
  </article>`

export default {
  id: 'widgets',
  nombre: 'Widgets',
  inspiracion: 'Pantalla de inicio del iPhone',
  render(raiz, d, api) {
    const hoyV = d.hoyResumen.ventas
    const prom = d.ventasResumen.promedio || 1
    const fracV = hoyV / prom
    const cierres = d.cierres
    const fracC = cierres.total ? cierres.cuadraron / cierres.total : 0
    const sem = d.ventasSemana.slice(-8)
    const mejor = sem.reduce((m, s, i, a) => (s.total > a[m].total ? i : m), 0)
    const cats = d.porCategoria.slice(0, 3)
    const resto = Math.max(0, 1 - cats.reduce((s, c) => s + c.parte, 0))
    const tonos = ['var(--wp-g1)', 'var(--wp-g2)', 'var(--wp-g3)']
    const saldos = d.saldoDiario.slice(-60).map((s) => Math.max(0, s.saldo))
    const dg = d.deltas.gasto
    const ult = d.ultimos.filter((u) => !u.anulado).slice(0, 4)
    const icTipo = { ingreso: ['arriba', '--wp-verde'], gasto: ['abajo', '--wp-rojo'], transferencia: ['banco', '--wp-azul'] }
    const apps = [
      ['barras', 'Ventas', '--wp-verde'],
      ['recibo', 'Gastos', '--wp-rojo'],
      ['banco', 'Banco', '--wp-azul'],
      ['ok', 'Cierres', '--wp-morado'],
      ['lista', 'Historial', '--wp-gris'],
      ['persona', 'Personas', '--wp-naranja'],
    ]
    const r = reloj()

    raiz.innerHTML = `
    <div class="wp-fondo" aria-hidden="true"></div>
    <div class="wp">
      <header class="wp-bloqueo wp-entra" style="--i:0">
        <p class="wp-fecha">${DIAS[SEM[r.sem]]} ${r.dia} de ${MESES[r.mes]}</p>
        <p class="wp-hora">${r.hora}</p>
        <p class="wp-lugar">Caja del Bar · Barrio Central</p>
      </header>

      <div class="wp-rej">
        ${widget('wp-grande', 1, 'Efectivo en caja', 'billetera', `
          <div class="wp-grande-c">
            <div class="wp-enorme">${cifra(d.caja.efectivo)}</div>
            <p class="wp-pastilla">Para transferir <b>${dinero(d.caja.paraTransferir)}</b></p>
            <div class="wp-saldo">${linea(saldos, { color: 'var(--ac)', alto: 100, escalonada: true, grosor: 2.5 })}</div>
            <p class="wp-pie">Efectivo día a día · últimos ${saldos.length} días</p>
          </div>`, '--wp-verde')}

        ${widget('wp-peq', 2, 'Ventas hoy', 'barras', `
          <div class="wp-peq-c">
            <div class="wp-anillo">${anillo(Math.min(1, fracV), { color: 'var(--ac)', fondo: 'var(--wp-riel)', grosor: 12 })}<span>${fracV >= 1 ? (Math.round(fracV * 10) / 10).toString().replace('.', ',') + '×' : Math.round(fracV * 100) + '%'}</span></div>
            <div class="wp-cifra">${cifra(hoyV)}</div>
            <p class="wp-sub">${fracV >= 1 ? 'más que un día normal' : 'de un día normal'} (${dinero(prom)})</p>
          </div>`, '--wp-verde')}

        ${widget('wp-peq', 3, 'Gastos hoy', 'recibo', `
          <div class="wp-peq-c wp-sin-anillo">
            <div class="wp-cifra wp-cifra-g">${cifra(d.hoyResumen.gastos)}</div>
            <p class="wp-sub">${d.hoyResumen.movimientos} movimientos hoy</p>
            ${dg === null ? '' : `<span class="wp-chip">${icono(dg > 0 ? 'arriba' : 'abajo')} ${porcentaje(dg)} <i>antes</i></span>`}
          </div>`, '--wp-rojo')}

        ${widget('wp-peq', 4, 'Cierres', 'ok', `
          <div class="wp-peq-c">
            <div class="wp-anillo">${anillo(fracC, { color: 'var(--ac)', fondo: 'var(--wp-riel)', grosor: 12 })}<span>${cierres.cuadraron}/${cierres.total}</span></div>
            <div class="wp-cifra wp-cifra-m">${Math.round(fracC * 100)}%</div>
            <p class="wp-sub">cuadraron bien</p>
          </div>`, '--wp-azul')}

        ${widget('wp-peq', 5, 'Por revisar', 'campana', `
          <div class="wp-peq-c wp-sin-anillo">
            <div class="wp-numero">${cifra(d.porRevisar.length, 'entero')}</div>
            <p class="wp-sub">${d.porRevisar.length === 1 ? 'movimiento' : 'movimientos'} con dudas</p>
          </div>`, '--wp-naranja')}

        ${widget('wp-med', 6, 'Ventas por semana', 'barras', `
          <div class="wp-med-c wp-semana">
            <div class="wp-col">${columnas(sem.map((s) => s.total), { color: 'var(--wp-col)', colorDestacado: 'var(--ac)', destacado: mejor, alto: 90, radio: 6, separacion: 0.3 })}</div>
            <p class="wp-pie"><b>Mejor:</b> ${dinero(sem[mejor].total)} · ${sem.length} semanas</p>
          </div>`, '--wp-verde')}

        ${widget('wp-med', 7, 'Últimos registros', 'campana', `
          <ul class="wp-lista">${ult
            .map((u, k) => {
              const [ic, c] = icTipo[u.tipo] ?? icTipo.ingreso
              const signo = u.tipo === 'ingreso' ? u.monto : -u.monto
              return `<li class="${k === 3 ? 'wp-extra' : ''}"><span class="wp-ic" style="--ac:var(${c})">${icono(ic)}</span>
                <span class="wp-txt"><b>${u.corto}</b><small>${u.detalle || u.persona}</small></span>
                <span class="wp-monto"><b style="color:var(${c === '--wp-azul' ? '--wp-azul' : c})">${dineroConSigno(signo)}</b><small>${relativo(d.hoy, u.fecha)}</small></span></li>`
            })
            .join('')}</ul>`, '--wp-rojo')}

        ${widget('wp-med', 8, 'En qué se gastó', 'recibo', `
          <div class="wp-med-c wp-gasto">
            <div class="wp-gasto-tot"><span class="wp-cifra-m">${cifra(d.totales.gasto)}</span><small>en total</small></div>
            <div class="wp-seg">${cats.map((c, k) => `<i style="flex:${Math.max(c.parte, 0.03)};background:${tonos[k]}"></i>`).join('')}${resto > 0.01 ? `<i style="flex:${resto};background:var(--wp-riel)"></i>` : ''}</div>
            <ul>${cats.map((c, k) => `<li><span style="background:${tonos[k]}"></span><em>${c.corto}</em><b>${dineroCorto(c.total)}</b><small>${Math.round(c.parte * 100)}%</small></li>`).join('')}</ul>
          </div>`, '--wp-rojo')}

        <nav class="wp-apps wp-entra" style="--i:9" aria-label="Accesos">
          ${apps.map(([ic, n, c], k) => `<button type="button" class="wp-app" style="--ac:var(${c});--k:${k}"><span class="wp-app-ic">${icono(ic)}</span><span class="wp-app-n">${n}</span></button>`).join('')}
        </nav>
      </div>
    </div>

    <div class="wp-puntos" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
    <nav class="wp-dock" aria-label="Menú">
      <button type="button" class="wp-d" aria-label="Caja" style="--ac:var(--wp-verde)">${icono('casa')}</button>
      <button type="button" class="wp-d" aria-label="Ventas" style="--ac:var(--wp-naranja)">${icono('barras')}</button>
      <button type="button" class="wp-d wp-reg" data-registrar>${icono('mas')}<span>Registrar</span></button>
      <button type="button" class="wp-d" aria-label="Historial" style="--ac:var(--wp-azul)">${icono('lista')}</button>
    </nav>`

    raiz.querySelector('[data-registrar]').addEventListener('click', api.registrar)
    raiz.addEventListener('touchstart', () => {}, { passive: true })
    const hora = raiz.querySelector('.wp-hora')
    const t = setInterval(() => (raiz.isConnected && hora.isConnected ? (hora.textContent = reloj().hora) : clearInterval(t)), 20000)
  },
}
