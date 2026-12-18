import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // The GitHub Pages workflow sets BASE_PATH (e.g. /senseBox-wiring/). Locally the app runs at /.
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
})
