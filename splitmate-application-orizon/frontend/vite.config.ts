import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // In development the browser talks to Vite, which forwards /api to the Spring Boot server (no CORS setup needed).
  server: { host: '0.0.0.0', port: 3000, proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8080' } },
  build: { chunkSizeWarningLimit: 700 },
});
