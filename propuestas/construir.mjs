// Construye las maquetas en un solo HTML (código, estilos, fuentes e imágenes adentro).
//   node propuestas/construir.mjs            → todas las propuestas que existan → salida/todas.html (+ .cuerpo.html para publicar)
//   node propuestas/construir.mjs bosque     → solo esa → salida/bosque.html (para probar una sin depender de las demás)
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const raizRepo = path.resolve(aqui, '..')
const ORDEN = ['bosque', 'hogar', 'sala', 'ambar', 'vino', 'widgets', 'aurora']
const pedidos = process.argv.slice(2)
const ids = (pedidos.length ? pedidos : ORDEN).filter((id) => fs.existsSync(path.join(aqui, `p-${id}.js`)))
if (!ids.length) throw new Error('No hay propuestas para construir (faltan p-<id>.js).')
const etiqueta = pedidos.length === 1 ? pedidos[0] : 'todas'

const salida = path.join(aqui, 'salida')
fs.mkdirSync(salida, { recursive: true })
const entrada = path.join(salida, `.entrada-${etiqueta}.js`)
fs.writeFileSync(entrada, `import { montar } from '../shell.js'\n${ids.map((id, i) => `import p${i} from '../p-${id}.js'`).join('\n')}\nmontar([${ids.map((_, i) => `p${i}`).join(', ')}])\n`)

const r = await build({ entryPoints: [entrada], bundle: true, format: 'iife', write: false, outdir: path.join(salida, '.tmp'), minify: true, loader: { '.css': 'css' }, external: ['__FUENTE_*', '__FOTO_*'], logLevel: 'error', legalComments: 'none' })
const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text
let css = r.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? ''

const uri = (archivo, tipo) => `data:${tipo};base64,${fs.readFileSync(archivo).toString('base64')}`
const fuente = (paquete, archivo) => uri(path.join(raizRepo, 'node_modules/@fontsource-variable', paquete, 'files', archivo), 'font/woff2')
const reemplazos = {
  __FUENTE_URBANIST__: fuente('urbanist', 'urbanist-latin-wght-normal.woff2'),
  __FUENTE_OUTFIT__: fuente('outfit', 'outfit-latin-wght-normal.woff2'),
  __FUENTE_JAKARTA__: fuente('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2'),
  __FUENTE_MANROPE__: fuente('manrope', 'manrope-latin-wght-normal.woff2'),
  __FOTO_BAR__: uri(path.join(raizRepo, 'public/acceso.webp'), 'image/webp'),
  __FOTO_DIFUSA__: uri(path.join(raizRepo, 'public/fondo.webp'), 'image/webp'),
}
for (const [clave, valor] of Object.entries(reemplazos)) css = css.split(clave).join(valor)

const cuerpo = `<title>Propuestas de Caja del Bar</title>\n<style>${css}</style>\n<script>${js.replace(/<\/script/gi, '<\\/script')}</script>\n`
const pagina = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>${cuerpo}</body></html>`
fs.writeFileSync(path.join(salida, `${etiqueta}.html`), pagina)
fs.writeFileSync(path.join(salida, `${etiqueta}.cuerpo.html`), cuerpo)
fs.rmSync(entrada)
console.log(`salida/${etiqueta}.html (${(pagina.length / 1024).toFixed(0)} KB) con: ${ids.join(', ')}`)
