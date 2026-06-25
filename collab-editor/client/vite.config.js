import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Base path matches the GitHub repo name so assets load correctly on gh-pages
  base: process.env.GITHUB_ACTIONS ? '/Real-Time-Collaborative-Code-Editor/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/health': 'http://localhost:1234',
      '/ping': 'http://localhost:1234',
    },
  },
});
