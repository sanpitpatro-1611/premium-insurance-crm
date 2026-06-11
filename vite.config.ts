import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/premium-insurance-crm/',
  plugins: [react()],
  server: {
    port: 4173,
  },
});
