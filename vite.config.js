import { defineConfig } from 'vite';

export default defineConfig({
  // Relative, so the same build works at any address, such as /ishus_sky/v2/.
  base: './',
  server: {
    host: true,
    open: true,
  },
  build: {
    target: 'es2020',
  },
});
