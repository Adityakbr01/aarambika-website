import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { aarambikaApi } from './src/server/apiPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [aarambikaApi(), react(), tailwindcss(), babel({ presets: [reactCompilerPreset()] })],
})
