import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const disableHmrClientConnect = () => ({
  name: 'disable-hmr-client-connect',
  apply: 'serve',
  enforce: 'post',
  transform(code, id) {
    if (id.includes('vite/dist/client/client.mjs')) {
      return code
        .replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR disabled in preview environment */'
        )
        .replace('throw new Error("send was called before connect");', 'return;')
        .replace('throw new Error("invoke was called before connect");', 'return;');
    }
    return null;
  },
});

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    disableHmrClientConnect(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      includeAssets: [
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        id: '/',
        name: 'Heater & Freezer Golf Club',
        short_name: 'Heater Golf',
        description:
          'Live golf tournament scoring, match play, handicaps, and clubhouse board built for on-course mobile use.',
        theme_color: '#8B1E24',
        background_color: '#8B1E24',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  server: {
    hmr: false,
    ws: false,
  },
});
