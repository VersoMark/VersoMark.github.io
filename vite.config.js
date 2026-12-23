import { defineConfig } from 'vite';
import { buildInfo } from './scripts/build-info.mjs';

export default defineConfig({
  // Relative base keeps the production build portable (sub-folders, local
  // static servers, or desktop shells) while Vite still serves from the root
  // during development.
  base: './',
  define: {
    __WEB_BUILD_VERSION__: JSON.stringify(buildInfo.webVersion),
  },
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
