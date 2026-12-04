import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Bibliothèques PDF chargées à la demande : on les pré-optimise au démarrage
  // pour éviter l'erreur « Outdated Optimize Dep » au premier export.
  optimizeDeps: {
    include: ['jspdf', 'jspdf-autotable'],
  },
  // L'API NestJS (dossier api/, port 3000) est servie sous /api : même adresse
  // que l'application, donc mêmes données navigateur (localStorage) qu'avant.
  server: {
    proxy: {
      '/api': process.env.API_URL || 'http://127.0.0.1:3000',
    },
  },
})
