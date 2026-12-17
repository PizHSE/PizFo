import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'assets/pizhse-logo.png', 'assets/pizhse-logo.svg'],
      manifest: {
        name: 'PizFö by PIZ HSE — Fire Department Operations & Readiness Suite',
        short_name: 'PizFö',
        description: 'Local-first open-source Fire Department Operations & Readiness Suite by PIZ HSE.',
        theme_color: '#182633',
        background_color: '#EBF0F4',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'assets/pizhse-logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
});
