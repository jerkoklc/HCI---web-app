import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': `http://127.0.0.1:${process.env.API_PORT || 5174}`,
    },
    fs: {
      strict: false,
    },
  },
  preview: {
    host:'0.0.0.0',
    proxy:{'/api':`http://127.0.0.1:${process.env.API_PORT || 5174}`},
  },
  build: {
    rollupOptions: {
      input: {
        main: '/index.html',
        sus: '/sus.html',
      },
    },
  },
});
