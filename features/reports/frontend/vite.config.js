import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Proxying /api to the FastAPI server means the browser only ever talks to
    // one origin in development, so CORS never enters the picture. The CORS
    // middleware on the backend is a fallback for other setups.
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
