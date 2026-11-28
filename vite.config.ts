/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Modo "demo" (propuestas de diseño): un solo archivo HTML con todo adentro (código, estilos, fuentes
// e imágenes) para publicarlo como página y abrirlo desde el celular; datos de ejemplo, sin service worker.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  return {
  base: demo ? './' : '/',
  resolve: {
    // "@/components/ui/..." como en shadcn; apunta al código de la app.
    alias: [{ find: /^@\//, replacement: '/src/bar/' }],
  },
  plugins: [
    react(),
    tailwindcss(),
    !demo && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icono.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Caja del Bar',
        short_name: 'Caja del Bar',
        description: 'Registra ventas, gastos, transferencias al banco y el cierre de caja, incluso sin internet.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#111513',
        theme_color: '#111513',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: demo
    ? {
        outDir: 'dist-demo',
        assetsInlineLimit: 100_000_000,
        rollupOptions: { output: { inlineDynamicImports: true } },
      }
    : {
        rollupOptions: {
          output: {
            // Librerías en archivos aparte: cambian poco, así el celular las mantiene en caché entre versiones.
            manualChunks(id: string) {
              if (/node_modules\/@supabase\//.test(id)) return 'supabase'
              if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
            },
          },
        },
      },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
  }
})
