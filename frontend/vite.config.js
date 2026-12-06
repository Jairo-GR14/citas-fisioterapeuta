import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    proxy: {
      // Conservar el Host del navegador para que Django valide Origin/CSRF.
      // No se usa changeOrigin: true ni se omite el middleware CSRF.
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
});
