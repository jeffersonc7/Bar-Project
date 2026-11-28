// Capturas para revisar una propuesta: celular (390×844) y escritorio (1440×900), modo oscuro y claro,
// y una captura completa del celular. Avisa si la página se sale a los lados o hay errores.
//   node propuestas/capturar.mjs bosque            (usa salida/bosque.html; constrúyela antes)
//   node propuestas/capturar.mjs bosque todas      (usa salida/todas.html)
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const [id, etiqueta = id] = process.argv.slice(2)
const pagina = path.join(aqui, 'salida', `${etiqueta}.html`)
const dir = path.join(aqui, 'salida', 'capturas')
fs.mkdirSync(dir, { recursive: true })
const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] })
for (const [ancho, alto] of [[390, 844], [1440, 900]]) {
  for (const modo of ['oscuro', 'claro']) {
    const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1 })
    await ctx.addInitScript((m) => localStorage.setItem('prop-modo', m), modo)
    const p = await ctx.newPage()
    const errores = []
    p.on('pageerror', (e) => errores.push(e.message.slice(0, 200)))
    p.on('console', (m) => m.type() === 'error' && errores.push(m.text().slice(0, 200)))
    await p.goto(`file://${pagina}#${id}`)
    await p.waitForTimeout(2200)
    const desborde = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    const base = path.join(dir, `${id}-${ancho}-${modo}`)
    await p.screenshot({ path: `${base}.png` })
    if (ancho === 390) await p.screenshot({ path: `${base}-completa.png`, fullPage: true })
    console.log(`${id} ${ancho} ${modo}: desborde=${desborde}px errores=${errores.length ? errores.join(' | ') : 0} → ${base}.png`)
    await ctx.close()
  }
}
await navegador.close()
