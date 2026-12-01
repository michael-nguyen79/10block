import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env['GAME_BASE_PATH'] || '/';

export default defineConfig({
  base,
  server: {
    port: 5173,
  },
  plugins: [
    {
      name: 'game-license',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'LICENSE.txt',
          source: readFileSync(new URL('./LICENSE', import.meta.url)),
        });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: '10Block',
        short_name: '10Block',
        description: 'Free, open-source 10×10 block puzzle. Web, iPad, iPhone.',
        theme_color: '#0F172A',
        background_color: '#0F172A',
        display: 'standalone',
        start_url: base === '/' ? '/' : `${base}index.html`,
        orientation: 'any',
        lang: 'en',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Workbox uses the registration scope to name and clean up precaches.
        globPatterns: ['**/*.{js,css,html,mp3,png,svg,ico,webmanifest}'],
      },
    }),
  ],
});
