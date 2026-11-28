// Monta las propuestas: selector arriba (anterior/siguiente, lista, modo claro/oscuro), cambia con el
// enlace (#bosque, #hogar...) y ofrece la ventana "Registrar" con la clave de la demo (1234).
import './base.css'
import { CATEGORIAS, CLAVE_DEMO, crearDemo, dinero, PERSONAS } from './datos.js'
import { contar, icono } from './piezas.js'

function leerModo() {
  try {
    const m = localStorage.getItem('prop-modo')
    if (m === 'claro' || m === 'oscuro') return m
  } catch {
    /* sin almacenamiento */
  }
  const visor = document.documentElement.getAttribute('data-theme')
  if (visor === 'light') return 'claro'
  if (visor === 'dark') return 'oscuro'
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'
}

export function montar(propuestas) {
  const demo = crearDemo()
  let modo = leerModo()
  let sesion = null
  const selector = document.createElement('header')
  selector.className = 'selector'
  const raiz = document.createElement('main')
  document.body.append(selector, raiz)

  const indiceDesdeEnlace = () => Math.max(0, propuestas.findIndex((p) => p.id === location.hash.slice(1)))
  let indice = indiceDesdeEnlace()

  const api = {
    registrar: () => abrirRegistro(),
    get modo() {
      return modo
    },
  }

  function pintar() {
    const p = propuestas[indice]
    raiz.className = `prop prop-${p.id}`
    raiz.dataset.modo = modo
    document.documentElement.dataset.modo = modo
    raiz.innerHTML = ''
    p.render(raiz, demo.datos, api)
    contar(raiz)
    pintarSelector()
  }

  function ir(paso) {
    indice = (indice + paso + propuestas.length) % propuestas.length
    history.replaceState(null, '', `#${propuestas[indice].id}`)
    scrollTo(0, 0)
    pintar()
  }

  function cambiarModo() {
    modo = modo === 'oscuro' ? 'claro' : 'oscuro'
    try {
      localStorage.setItem('prop-modo', modo)
    } catch {
      /* sin almacenamiento */
    }
    pintar()
  }

  function pintarSelector() {
    const p = propuestas[indice]
    selector.innerHTML = `
      <button type="button" data-paso="-1" aria-label="Propuesta anterior">${icono('izquierda')}</button>
      <button type="button" class="selector-nombre" aria-haspopup="true" aria-expanded="false">
        <span class="selector-num">${indice + 1}/${propuestas.length}</span><span>${p.nombre}</span><span class="selector-ref">· ${p.inspiracion}</span>
      </button>
      <button type="button" data-paso="1" aria-label="Propuesta siguiente">${icono('derecha')}</button>
      <button type="button" class="selector-modo" aria-label="Cambiar a modo ${modo === 'oscuro' ? 'claro' : 'oscuro'}">${icono(modo === 'oscuro' ? 'sol' : 'luna')}</button>`
    selector.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => ir(Number(b.dataset.paso))))
    selector.querySelector('.selector-modo').addEventListener('click', cambiarModo)
    selector.querySelector('.selector-nombre').addEventListener('click', abrirMenu)
  }

  function abrirMenu(e) {
    const boton = e.currentTarget
    const abierto = document.querySelector('.selector-menu')
    if (abierto) return abierto.remove()
    boton.setAttribute('aria-expanded', 'true')
    const menu = document.createElement('nav')
    menu.className = 'selector-menu'
    menu.setAttribute('aria-label', 'Propuestas')
    menu.innerHTML = propuestas
      .map((p, i) => `<button type="button" data-i="${i}" ${i === indice ? 'aria-current="true"' : ''}><span class="selector-num" style="background:#f4f4f5;color:#111;border-radius:999px;padding:3px 8px;font-size:12px">${i + 1}</span><span><strong>${p.nombre}</strong><small>Inspirada en ${p.inspiracion}</small></span></button>`)
      .join('')
    document.body.append(menu)
    const cerrar = () => {
      menu.remove()
      boton.setAttribute('aria-expanded', 'false')
      document.removeEventListener('click', fuera, true)
    }
    const fuera = (ev) => {
      if (!menu.contains(ev.target) && ev.target !== boton && !boton.contains(ev.target)) cerrar()
    }
    menu.querySelectorAll('[data-i]').forEach((b) =>
      b.addEventListener('click', () => {
        indice = Number(b.dataset.i)
        history.replaceState(null, '', `#${propuestas[indice].id}`)
        cerrar()
        scrollTo(0, 0)
        pintar()
      }),
    )
    setTimeout(() => document.addEventListener('click', fuera, true))
  }

  /* ---------- Registrar (demo: clave 1234) ---------- */
  function abrirRegistro() {
    const fondo = document.createElement('div')
    fondo.className = 'modal-fondo'
    fondo.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo"></div>'
    const caja = fondo.querySelector('.modal')
    raiz.append(fondo)
    const cerrar = () => fondo.remove()
    fondo.addEventListener('click', (e) => e.target === fondo && cerrar())
    fondo.addEventListener('keydown', (e) => e.key === 'Escape' && cerrar())
    sesion ? pasoFormulario(caja, cerrar) : pasoAcceso(caja, cerrar)
  }

  function pasoAcceso(caja, cerrar) {
    let persona = null
    caja.innerHTML = `
      <h2 id="modal-titulo">Registrar en la caja</h2>
      <p>Es una demo: la clave del bar es <strong>${CLAVE_DEMO}</strong>.</p>
      <label>¿Quién eres?</label>
      <div class="chips">${PERSONAS.map((n) => `<button type="button" aria-pressed="false" data-persona="${n}">${n}</button>`).join('')}</div>
      <label for="modal-clave">Clave del bar</label>
      <input id="modal-clave" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="4 números">
      <div class="error" role="alert"></div>
      <button type="button" class="primario">Continuar</button>
      <button type="button" class="secundario">Cancelar</button>`
    caja.querySelectorAll('[data-persona]').forEach((b) =>
      b.addEventListener('click', () => {
        persona = b.dataset.persona
        caja.querySelectorAll('[data-persona]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      }),
    )
    caja.querySelector('.secundario').addEventListener('click', cerrar)
    caja.querySelector('.primario').addEventListener('click', () => {
      const clave = caja.querySelector('#modal-clave').value
      const error = caja.querySelector('.error')
      if (!persona) return (error.textContent = 'Elige tu nombre.')
      if (clave !== CLAVE_DEMO) return (error.textContent = `Clave incorrecta. En la demo es ${CLAVE_DEMO}.`)
      sesion = persona
      pasoFormulario(caja, cerrar)
    })
    caja.querySelector('#modal-clave').focus()
  }

  function pasoFormulario(caja, cerrar) {
    let tipo = 'venta'
    let categoriaId = 5
    const gastos = CATEGORIAS.filter((c) => c.tipo === 'gasto')
    const pintarForm = () => {
      caja.innerHTML = `
        <h2 id="modal-titulo">Registrar</h2>
        <p>Como ${sesion}. Se suma a la caja al instante.</p>
        <label>¿Qué registras?</label>
        <div class="chips">
          <button type="button" data-tipo="venta" aria-pressed="${tipo === 'venta'}">Venta</button>
          <button type="button" data-tipo="gasto" aria-pressed="${tipo === 'gasto'}">Gasto</button>
        </div>
        ${tipo === 'gasto' ? `<label>Categoría</label><div class="chips">${gastos.map((c) => `<button type="button" data-cat="${c.id}" aria-pressed="${c.id === categoriaId}">${c.corto}</button>`).join('')}</div>` : ''}
        <label for="modal-monto">Monto</label>
        <input id="modal-monto" inputmode="decimal" placeholder="0.00" autocomplete="off">
        <div class="error" role="alert"></div>
        <button type="button" class="primario">Guardar</button>
        <button type="button" class="secundario">Cancelar</button>`
      caja.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => ((tipo = b.dataset.tipo), pintarForm())))
      caja.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => ((categoriaId = Number(b.dataset.cat)), pintarForm())))
      caja.querySelector('.secundario').addEventListener('click', cerrar)
      caja.querySelector('.primario').addEventListener('click', () => {
        const monto = Number(caja.querySelector('#modal-monto').value.replace(',', '.'))
        const error = caja.querySelector('.error')
        if (!(monto > 0) || monto > 2000) return (error.textContent = 'Escribe un monto entre $0.01 y $2,000.')
        const datos = demo.registrar({ categoriaId: tipo === 'venta' ? 1 : categoriaId, monto, persona: sesion })
        cerrar()
        pintar()
        avisar(`Guardado. Efectivo en caja: ${dinero(datos.caja.efectivo)}`)
      })
      caja.querySelector('#modal-monto').focus()
    }
    pintarForm()
  }

  function avisar(texto) {
    const t = document.createElement('div')
    t.className = 'aviso-toast'
    t.setAttribute('role', 'status')
    t.textContent = texto
    raiz.append(t)
    setTimeout(() => t.remove(), 3200)
  }

  window.addEventListener('hashchange', () => {
    indice = indiceDesdeEnlace()
    pintar()
  })
  pintar()
}
