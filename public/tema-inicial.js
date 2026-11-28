// Fija el tema (claro u oscuro) antes de pintar la página, para que no parpadee el equivocado.
// Si la persona ya eligió uno con el botón, se respeta; si no, se sigue la preferencia del teléfono.
// Va en un archivo aparte (no en línea en index.html) porque la CSP solo permite scripts propios.
;(function () {
  var t = null
  try {
    t = localStorage.getItem('bar-tema')
  } catch (e) {
    /* modo privado o almacenamiento bloqueado */
  }
  if (t !== 'claro' && t !== 'oscuro') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'
  }
  document.documentElement.setAttribute('data-tema', t)
})()
