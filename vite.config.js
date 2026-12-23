import { defineConfig } from 'vite';

export default defineConfig({
  // Relative, so the same build works at /ishus_sky/ and at /ishus_sky/v1/.
  base: './',
  server: {
    host: true,
    open: true,
  },
  build: {
    target: 'es2020',
  },
});
