import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-libs',
              test: /[\\/]node_modules[\\/](lucide-react|zustand|zod)[\\/]/,
              priority: 25,
            },
            {
              name: 'core-io-codecs',
              test: /[\\/]src[\\/]core[\\/](io|recovery|ai|assets)[\\/]/,
              priority: 20,
            },
            {
              name: 'core-pdi-assistants',
              test: /[\\/]src[\\/]core[\\/](assistants|raster[\\/]imageReference)/,
              priority: 18,
            },
            {
              name: 'ui-dialogs',
              test: /[\\/]src[\\/]components[\\/]dialogs[\\/]/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    css: true,
  },
});
