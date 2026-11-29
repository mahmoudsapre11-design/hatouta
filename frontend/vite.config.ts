import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser talks to /api; Vite forwards it to the NestJS server (no CORS problems in development).
// Change the target if your API runs on another port.
export default defineConfig({
  base: '/hatouta/frontend/dist/',
  // باقي الإعدادات مثل plugins...

  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
    },
  },
});
