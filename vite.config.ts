import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
import { studioSavePlugin } from './scripts/studioSavePlugin';

export default defineConfig({
  base: './',
  plugins: [studioSavePlugin(fileURLToPath(new URL('.', import.meta.url)))],
  resolve: {
    alias: {
      '@engine': fileURLToPath(new URL('./src/engine', import.meta.url)),
      '@game': fileURLToPath(new URL('./src/game', import.meta.url)),
      '@render': fileURLToPath(new URL('./src/render', import.meta.url)),
      '@input': fileURLToPath(new URL('./src/input', import.meta.url)),
      '@audio': fileURLToPath(new URL('./src/audio', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
