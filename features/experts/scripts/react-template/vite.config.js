import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* The API stays on the node:http server. Vite proxies to it in dev so the
   browser sees one origin and nothing needs CORS. Point VITE_API_TARGET at a
   deployed server when you build for production. */
const target = process.env.VITE_API_TARGET ?? 'http://127.0.0.1:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target, changeOrigin: true } }
  },
  build: { outDir: 'dist', sourcemap: true }
});
