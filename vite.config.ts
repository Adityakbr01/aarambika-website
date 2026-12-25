import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { requests } from './server/requests'

// https://vite.dev/config/
export default defineConfig({
  // Keep the dev server independent of ad-hoc Vite SSR and test caches.
  cacheDir: 'node_modules/.vite-aarambika',
  resolve: { dedupe: ['gsap'] },
  optimizeDeps: { include: ['react-dom', 'react-dom/client'], exclude: ['sheryjs'] },
  plugins: [{
    // Shery's monolithic entry eagerly runs ControlKit (which fails in strict
    // mode) and imports a second Three.js. Compile only its text export.
    name: 'shery-text-only',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/sheryjs/src/Effects.js')) return
      const effect = this.parse(code).body.find(node =>
        node.type === 'ExportNamedDeclaration' &&
        node.declaration?.type === 'FunctionDeclaration' &&
        node.declaration.id?.name === 'textAnimate')
      if (!effect) this.error('Shery.js textAnimate export missing')
      return `import gsap, { Expo } from 'gsap'\n${code.slice(effect.start, effect.end)}`
    },
  }, react(), tailwindcss(), babel({ presets: [reactCompilerPreset()] }), {
    name: 'aarambika-requests',
    configureServer(server) { server.middlewares.use(requests) },
    configurePreviewServer(server) { server.middlewares.use(requests) },
  }],
})
