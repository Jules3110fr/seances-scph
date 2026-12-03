import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// VITE_BASE : sous-dossier de publication (ex. "/mon-depot/" pour GitHub Pages "projet").
// Laisser vide / "/" pour Cloudflare Pages ou un domaine personnalisé.
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'logo-192.png', 'logo-640.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Séances SCPH Jeunes',
        short_name: 'Séances SCPH',
        description: 'Séances d’entraînement des catégories jeunes du SC Parthenay Handball',
        lang: 'fr',
        theme_color: '#66306E',
        background_color: '#FFFFFF',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,mjs,webmanifest}', 'demo/*'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Fichiers de séances (PDF / images) : une fois vus, disponibles hors-ligne.
            urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/sessions/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'scph-fichiers',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Données (catégories, semaines...) : réseau d'abord, cache en secours.
            urlPattern: ({ url, request }) => url.pathname.includes('/rest/v1/') && request.method === 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'scph-donnees',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: { target: 'es2020' },
});
