import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Génère dist/sw.js à partir de src/sw.js, avec la liste des fichiers à garder
// hors ligne et une version qui change dès que l'un d'eux change.
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const modele = readFileSync('src/sw.js', 'utf8')
        const empreinte = createHash('sha256').update(modele)
        const publics = readdirSync('public')
        for (const f of publics) empreinte.update(f).update(readFileSync(`public/${f}`))
        const produits = Object.values(bundle)
        for (const f of produits) empreinte.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source)
        const fichiers = ['./', ...publics, ...produits.map((f) => f.fileName).filter((f) => f !== 'index.html')]
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: modele
            .replace('__VERSION__', empreinte.digest('hex').slice(0, 12))
            .replace('__FICHIERS__', JSON.stringify(fichiers)),
        })
      },
    },
  }
}

// Chemins relatifs : l'app fonctionne aussi sous /pain-app/ (GitHub Pages).
export default defineConfig({ base: './', plugins: [react(), serviceWorker()] })
