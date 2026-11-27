import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Port musí odpovídat backendu – oba čtou proměnnou PORT, výchozí 3001
const BACKEND = `http://localhost:${process.env.PORT ?? 3001}`

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  // API požadavky přesměrujeme na Express backend (dev i `vite preview`)
  server: { proxy: { '/api': BACKEND } },
  preview: { proxy: { '/api': BACKEND } },
})
