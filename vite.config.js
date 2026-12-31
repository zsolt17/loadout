import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves this project under /loadout/, and `npm run preview` does the
// same; the dev server stays at '/'.
const PAGES_BASE = '/loadout/'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        // id, scope and start_url stay inside /loadout/: the strength app is
        // installed from the same origin and must remain a separate app.
        id: PAGES_BASE,
        scope: PAGES_BASE,
        start_url: PAGES_BASE,
        name: 'Loadout',
        short_name: 'Loadout',
        description: 'A personal digital wardrobe.',
        theme_color: '#121311',
        background_color: '#121311',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Prefixes the cache names. Cache storage is shared with the strength app.
        cacheId: 'loadout',
        globPatterns: ['**/*.{js,css,html,png,svg}'],
      },
    }),
  ],
}))
