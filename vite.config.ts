import { defineConfig } from 'vite'

// `vite build --mode offline` feeds scripts/inline.mjs: relative paths, one CSS file,
// one JS chunk and every font inlined as a data URL.
export default defineConfig(({ mode }) => mode === 'offline' ? {
  base: './',
  build: { outDir: 'dist-offline', assetsInlineLimit: 50_000_000, cssCodeSplit: false, modulePreload: false },
} : {
  // Relative paths so the site works from GitHub Pages' /neko-cafe/ sub-path.
  base: './',
})
