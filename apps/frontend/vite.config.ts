import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/guess': 'http://localhost:3000',
      '/word': 'http://localhost:3000',
      '/hint': 'http://localhost:3000',
    },
  },
});
