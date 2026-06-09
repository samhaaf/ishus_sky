import { defineConfig } from 'vite';

export default defineConfig({
  // served from https://samhaaf.github.io/ishus_sky/ in production
  base: process.env.GITHUB_ACTIONS ? '/ishus_sky/' : '/',
  server: {
    host: true,
    open: true,
  },
  build: {
    target: 'es2020',
  },
});
