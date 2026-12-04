import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

// Custom UI is served from a sub-path inside an iframe, so every asset URL stays relative.
export default defineConfig({
  root,
  base: './',
  plugins: [react()],
  build: { outDir: 'build', emptyOutDir: true },
  server: { port: 5191, strictPort: true },
})
