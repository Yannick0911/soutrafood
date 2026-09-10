import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// En-têtes de sécurité HTTP (10-security-checklist.md) : le middleware côté
// API (main.py) ne protège que les réponses JSON, jamais le document HTML/JS
// réellement exposé au navigateur — seul `vite preview` sert ce build
// localement aujourd'hui, d'où ces en-têtes posés ici plutôt qu'ailleurs.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
  'Content-Security-Policy': "default-src 'self'",
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    headers: SECURITY_HEADERS,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
