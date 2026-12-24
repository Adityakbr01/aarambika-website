import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { requests } from './server/requests'

// https://vite.dev/config/
export default defineConfig({
  // Keep the dev server independent of ad-hoc Vite SSR and test caches.
  cacheDir: 'node_modules/.vite-aarambika',
  optimizeDeps: { include: ['react-dom', 'react-dom/client'] },
  plugins: [react(), tailwindcss(), babel({ presets: [reactCompilerPreset()] }), {
    name: 'aarambika-requests',
    configureServer(server) { server.middlewares.use(requests) },
    configurePreviewServer(server) { server.middlewares.use(requests) },
  }],
})
