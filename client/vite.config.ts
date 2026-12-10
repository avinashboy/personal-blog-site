import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development /api goes to the Express API, so the browser code always calls relative /api paths.
// The proxy says the connection is HTTPS, like the TLS front door will, so the API sets its Secure session cookie
// (browsers accept Secure cookies from http://localhost).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000', headers: { 'X-Forwarded-Proto': 'https' } },
    },
  },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
