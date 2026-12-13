import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Alamat backend diatur lewat VITE_API_BASE_URL (lihat .env.example), bukan ditanam di komponen.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
