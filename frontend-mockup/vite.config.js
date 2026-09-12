import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// En-têtes de sécurité HTTP (10-security-checklist.md) : le middleware côté
// API (main.py) ne protège que les réponses JSON, jamais le document HTML/JS
// réellement exposé au navigateur — seul `vite preview` sert ce build
// localement aujourd'hui, d'où ces en-têtes posés ici plutôt qu'ailleurs.
// connect-src explicite vers l'API locale : sans lui, `default-src 'self'`
// s'applique aussi aux fetch() et bloque silencieusement tous les appels
// à l'API (aucune erreur visible hors console navigateur) — régression
// découverte en testant le vrai build de production dans un navigateur,
// pas seulement en vérifiant les en-têtes avec curl.
// img-src explicite (self + data:) : les photos de paniers/dons sont des
// data URI (base64), qui héritent sinon de default-src 'self' et sont
// bloquées en silence — même classe de bug que connect-src ci-dessus,
// trouvée en écran réel (icône cassée + alt affiché), pas en curl -I.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
  'Content-Security-Policy':
    // Origine du tunnel backend ajoutée temporairement pour la démo distante
    // (DETTE.md) — à retirer après la démo, cf. commande de reset.
    "default-src 'self'; connect-src 'self' http://127.0.0.1:8010 http://localhost:8010 https://sol-weekends-narrow-reach.trycloudflare.com; img-src 'self' data:",
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    headers: SECURITY_HEADERS,
    // Hôte du tunnel ajouté temporairement pour la démo distante (DETTE.md)
    // — Vite bloque par défaut tout Host non reconnu (anti DNS-rebinding).
    // À retirer après la démo, cf. commande de reset.
    allowedHosts: ['integrated-quantity-sponsors-physics.trycloudflare.com'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
