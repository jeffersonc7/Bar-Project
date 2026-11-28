// Junta el build de la demo (dist-demo/) en un solo HTML para publicarlo como página: el visor no
// carga scripts sueltos, así que el código, los estilos y las imágenes van adentro. El visor pone su
// propio <html>/<head>/<body>, así que se quitan los del build.
//   uso: node scripts/empaquetar-demo.mjs dist-demo salida.html
import fs from 'node:fs'
import path from 'node:path'

const [dir = 'dist-demo', salida = 'propuestas-bar.html'] = process.argv.slice(2)
const leer = (f) => fs.readFileSync(path.join(dir, f))
const datos = (f, tipo) => `data:${tipo};base64,${leer(f).toString('base64')}`
// Las imágenes pueden venir como "/fondo.webp", "./fondo.webp" o "../fondo.webp" (el CSS queda en assets/).
const imagenes = { 'fondo.webp': datos('fondo.webp', 'image/webp'), 'acceso.webp': datos('acceso.webp', 'image/webp') }
const conImagenes = (texto) =>
  Object.entries(imagenes).reduce((t, [nombre, uri]) => t.replace(new RegExp(`(?:\\.\\./|\\./|/)${nombre.replace('.', '\\.')}`, 'g'), () => uri), texto)

let html = leer('index.html').toString('utf8')
html = html.replace(/<link rel="stylesheet"[^>]*href="\.?\/?(assets\/[^"]+\.css)"[^>]*>/g, (_, f) => `<style>${conImagenes(leer(f).toString('utf8'))}</style>`)
html = html.replace(/<script type="module" crossorigin src="\.?\/?(assets\/[^"]+\.js)"><\/script>/g, (_, f) =>
  `<script type="module">${conImagenes(leer(f).toString('utf8')).replace(/<\/script/gi, '<\\/script')}</script>`,
)
html = html.replace(/<script src="\.?\/?tema-inicial\.js"><\/script>/, () => `<script>${leer('tema-inicial.js').toString('utf8')}</script>`)
html = html.replace(/<link rel="(icon|apple-touch-icon|manifest|modulepreload)"[^>]*>\s*/g, '')
html = html.replace(/<meta (name="viewport"|charset|name="theme-color")[^>]*>\s*/g, '')
html = html.replace(/<!doctype html>/i, '').replace(/<\/?html[^>]*>/g, '').replace(/<\/?head>/g, '').replace(/<\/?body>/g, '')
html = html.replace(/<title>[^<]*<\/title>/, '<title>Estilos de Caja del Bar</title>')
fs.writeFileSync(salida, html.trim() + '\n')
const kb = (fs.statSync(salida).size / 1024).toFixed(0)
const sueltos = html.match(/(src|href)="\.?\/?(assets\/|[a-z-]+\.(js|css|webp|png|svg|woff2))/g) ?? []
console.log(`${salida}: ${kb} KB; referencias a archivos sueltos: ${sueltos.length ? sueltos.join(', ') : 'ninguna'}`)
