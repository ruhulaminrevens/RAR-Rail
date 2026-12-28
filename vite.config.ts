import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  root: '.',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*'],
      manifest: {
        name: 'RAR Rail — Bangladesh Railway Family Hub',
        short_name: 'RAR Rail',
        description:
          'Bangladesh Railway ticket countdown, split journeys, seat assistant, station board, coach position and family ticket vault.',
        theme_color: '#1b2163',
        background_color: '#1b2163',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        lang: 'bn',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache only static UI shell and reviewed offline timetables. Never cache private /api responses.
        importScripts: ['/push-sw.js'],
        globPatterns: ['**/*.{js,css,html}', 'assets/anek-bangla-{bengali,latin}-wght-*.woff2'],
        globIgnores: ['push-sw.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Hashed files such as the PDF reader: kept after the first use.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    target: 'es2022',
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
});
