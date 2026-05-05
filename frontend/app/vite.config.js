import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/option_tradse/' : '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/analyze': 'http://localhost:8000',
      '/provider-data': 'http://localhost:8000',
      '/health': 'http://localhost:8000'
    }
  }
})
