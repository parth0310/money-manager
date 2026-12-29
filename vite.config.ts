import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the app from a subfolder named after the repository.
  base: '/money-manager/',
  plugins: [react(), tailwindcss()],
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
    include: ['src/**/*.test.{ts,tsx}'],
    env: { VITE_SUPABASE_URL: 'https://supabase.test' },
    setupFiles: ['./src/test/setup.ts'],
  },
});
