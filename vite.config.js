import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base keeps the production build portable (sub-folders, local
  // static servers, or desktop shells) while Vite still serves from the root
  // during development.
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
});
