/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    // "@/components/ui/..." como en shadcn; apunta al código de la app.
    alias: [{ find: /^@\//, replacement: '/src/bar/' }],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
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
        // Blanco, como el tema de la app (antes había tres colores distintos: manifest, meta y fondo).
        background_color: '#ffffff',
        theme_color: '#ffffff',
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
  build: {
    rollupOptions: {
      output: {
        // Librerías en archivos aparte: cambian poco, así el celular las mantiene en caché entre versiones.
        manualChunks(id) {
          if (/node_modules\/@supabase\//.test(id)) return 'supabase'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          // Los gráficos (recharts y sus dependencias) cambian casi nunca; el código de la pantalla sí.
          if (/node_modules\/(recharts|d3-[^/]+|victory-vendor|es-toolkit|immer|reselect|redux|@reduxjs|react-redux|decimal\.js-light|eventemitter3|tiny-invariant|internmap)\//.test(id)) return 'graficos'
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
