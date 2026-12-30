import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the app from a subfolder named after the repository.
  base: '/money-manager/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version waits until the user agrees to reload.
      registerType: 'prompt',
      manifest: {
        name: 'Pfennig',
        short_name: 'Pfennig',
        description: 'A personal money manager.',
        lang: 'en',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      // Keeps only the app itself. Nobody's data ever goes in here.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // Shows notifications.
        importScripts: ['push.js'],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Changes rarely, so browsers can keep it when the app is updated.
        codeSplitting: {
          groups: [{ name: 'supabase', test: /node_modules\/@supabase/ }],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
    env: { VITE_SUPABASE_URL: 'https://supabase.test' },
    setupFiles: ['./src/test/setup.ts'],
  },
});
