import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    globals: true,
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8788',
    },
  },
})
