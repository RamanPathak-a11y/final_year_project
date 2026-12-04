import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev: the client runs on 5173 and proxies /api to the Express server on 5000.
// Production: Express serves client/dist, so the API is same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    // Auth tests hash real passwords (scrypt) and drive whole pages; give slow CI machines room.
    testTimeout: 15000,
  },
})
