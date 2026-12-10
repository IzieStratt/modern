import react from '@vitejs/plugin-react'
import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/**
 * Static hosts like GitHub Pages have no SPA rewrites; serving index.html as
 * 404.html makes deep links (/friends, /albums/…) load the app.
 */
function spaFallback(): Plugin {
  let outDir = 'dist'
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    async closeBundle() {
      await copyFile(resolve(outDir, 'index.html'), resolve(outDir, '404.html'))
    },
  }
}

// VITE_BASE lets the app live under a sub-path, e.g. "/modern/" on <user>.github.io.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), spaFallback()],
  build: {
    // Firebase alone is ~680 kB minified; it's split into its own cached chunk.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase'
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion'
        },
      },
    },
  },
})
