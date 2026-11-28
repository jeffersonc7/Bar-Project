// Fija el tema (claro u oscuro) y el estilo de la propuesta antes de pintar la página, para que no
// parpadee el equivocado. Tema: el que la persona eligió con el botón; si no, el del visor o el del
// teléfono. Va en un archivo aparte (no en línea en index.html) porque la CSP solo permite scripts propios.
;(function () {
  var raiz = document.documentElement
  var t = null
  var e = null
  try {
    t = localStorage.getItem('bar-tema')
    e = localStorage.getItem('bar-estilo')
  } catch (error) {
    /* modo privado o almacenamiento bloqueado */
  }
  if (t !== 'claro' && t !== 'oscuro') {
    var visor = raiz.getAttribute('data-theme')
    if (visor === 'light') t = 'claro'
    else if (visor === 'dark') t = 'oscuro'
    else t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'
  }
  raiz.setAttribute('data-tema', t)
  raiz.setAttribute('data-estilo', /^(lima|bosque|casa|sala|ambar|vino|hielo)$/.test(e || '') ? e : 'lima')
})()
