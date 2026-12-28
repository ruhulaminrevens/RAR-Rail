import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { version } from './package.json';
import { SCENE_HTML } from './web/src/lib/scene';

/** The time of the commit, not of the build, so building the same code again is not a new version. */
function releasedAt(): string {
  try {
    return new Date(execFileSync('git', ['log', '-1', '--format=%cI'], { encoding: 'utf8' }).trim()).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

export default defineConfig({
  root: '.',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_RELEASED_AT__: JSON.stringify(releasedAt()),
  },
  plugins: [
    react(),
    { name: 'railway-scene', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--railway-scene-->', SCENE_HTML) } },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*'],
      manifest: {
        name: 'RAR Rail — Bangladesh Railway Family Hub',
        short_name: 'RAR Rail',
        description:
          'Bangladesh Railway ticket countdown, split journeys, seat assistant, station board, coach position and family ticket vault.',
        theme_color: '#0a3d5e',
        background_color: '#0a3d5e',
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
        cacheId: 'rar-rail',
        importScripts: ['/sw-extra.js'],
        globPatterns: ['**/*.{js,css,html}', 'assets/*.woff2', 'assets/*.svg'],
        globIgnores: ['sw-extra.js', 'assets/Train3d-*', 'assets/LiveMap-*', 'assets/maplibre-*'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Hashed files such as the PDF reader: kept after the first use.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'rar-rail-assets', expiration: { maxEntries: 20 } },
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
    rollupOptions: {
      output: {
        // Names of their own, so that the big map code stays out of the offline copy and React is kept over updates
        manualChunks: (id) => (/node_modules\/maplibre-gl/.test(id) ? 'maplibre' : /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react' : undefined),
      },
    },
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
