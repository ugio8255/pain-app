import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Chemins relatifs : l'app fonctionne aussi sous /pain-app/ (GitHub Pages).
export default defineConfig({ base: './', plugins: [react()] })
