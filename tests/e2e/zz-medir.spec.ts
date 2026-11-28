import { test } from '@playwright/test'
import { simularSupabase } from './simulador'
test('medir carga', async ({ browser }) => {
  const filas: string[] = []
  for (let i = 0; i < 5; i++) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
    await simularSupabase(page, { retrasoPanelMs: 700 })
    const marcas: Record<string, number> = {}
    const t0 = Date.now()
    page.on('request', (r) => {
      if (/Contenido-.*\.js/.test(r.url())) marcas.chunkInicia ??= Date.now() - t0
      if (/panel_publico/.test(r.url())) marcas.rpcInicia ??= Date.now() - t0
    })
    await page.goto('http://127.0.0.1:4174/')
    await page.locator('#resumen').getByText('$241.68').first().waitFor()
    marcas.resumenListo = Date.now() - t0
    filas.push(JSON.stringify(marcas))
    await ctx.close()
  }
  console.log('MEDIDA\n' + filas.join('\n'))
})
