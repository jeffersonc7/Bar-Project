import { describe, expect, it } from 'vitest'
import cabeceras from '../public/_headers?raw'
import vercel from '../vercel.json'

const cabecera = (clave: string) => vercel.headers.flatMap((g) => g.headers).find((h) => h.key === clave)?.value ?? ''

describe('cabeceras de seguridad', () => {
  const csp = cabecera('Content-Security-Policy')

  it('la CSP de Vercel y la de Netlify/Cloudflare (_headers) son idénticas', () => {
    expect(csp).not.toBe('')
    expect(cabeceras).toContain(`Content-Security-Policy: ${csp}`)
  })

  it('es estricta: sin unsafe-inline en scripts ni estilos de hoja, sin data:/blob:, sin formularios hacia fuera', () => {
    const directiva = (nombre: string) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${nombre} `)) ?? ''
    expect(directiva('script-src')).toBe("script-src 'self'")
    expect(directiva('style-src-elem')).toBe("style-src-elem 'self'")
    expect(directiva('img-src')).toBe("img-src 'self'")
    expect(directiva('font-src')).toBe("font-src 'self'")
    expect(directiva('form-action')).toBe("form-action 'none'")
    expect(directiva('connect-src')).toBe("connect-src 'self' https://mhvzuhpcguaresgibjei.supabase.co") // sin wss: Realtime no se usa
    expect(csp).not.toMatch(/data:|blob:|wss:/)
  })

  it('/assets (archivos con hash) se guardan un año, y el service worker no', () => {
    expect(vercel.headers.find((g) => g.source === '/assets/(.*)')?.headers[0]?.value).toBe('public, max-age=31536000, immutable')
    expect(cabeceras).toMatch(/\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/)
    expect(vercel.headers.find((g) => g.source === '/sw.js')?.headers[0]?.value).toBe('no-cache')
  })
})
