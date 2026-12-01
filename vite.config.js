import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Where the dev server forwards /api:
  //   npm run dev       -> your local backend (http://localhost:3001)
  //   npm run dev:live  -> the deployed Render backend (public address, no secret)
  // VITE_PROXY_TARGET in a local, git-ignored .env.local overrides both.
  const RENDER_API = 'https://smart-navigation-be.onrender.com'
  const apiTarget = env.VITE_PROXY_TARGET || (mode === 'live' ? RENDER_API : 'http://localhost:3001')

  return {
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'tcc-logo.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'TCC Campus Navigator',
        short_name: 'TCC Nav',
        description: 'Find your way around the TCC campus.',
        theme_color: '#055a8f',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Campus data + events: try the network, fall back to the cached copy offline.
            urlPattern: ({ url }) => url.pathname === '/api/map' || url.pathname === '/api/events',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'campus-api',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // Building and room photos never change (a new upload gets a new id): keep them.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/photos/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'campus-photos',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Navigation map (MapLibre + OpenFreeMap): styles, vector tiles, fonts, icons.
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'nav-map',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // The navigation screen (with MapLibre, ~1 MB) is cached the first time it is used,
            // not downloaded in the background by every visitor (see globIgnores).
            urlPattern: ({ url }) => /\/assets\/LiveNavigation-.*\.(js|css)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'nav-screen', expiration: { maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
        ],
        globIgnores: ['**/LiveNavigation-*'],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true, secure: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true, secure: true },
    },
  },
  }
})
