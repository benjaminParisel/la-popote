import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const CREME = '#FFFBEC'

export default defineConfig(({ command, mode }) => {
  // Build de production : domaine et identifiants Access lus dans .env.production (hors dépôt public).
  const env = loadEnv(mode, process.cwd(), '')
  const prod =
    command === 'build' && env.PROD_DOMAIN
      ? {
          routes: [{ pattern: env.PROD_DOMAIN, custom_domain: true }],
          vars: { ACCESS_TEAM_DOMAIN: env.ACCESS_TEAM_DOMAIN ?? '', ACCESS_AUD: env.ACCESS_AUD ?? '' },
        }
      : undefined
  return {
    plugins: [
      react(),
      tailwindcss(),
      cloudflare(prod ? { config: prod } : {}),
      ...VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.js',
        injectManifest: { injectionPoint: undefined }, // aucun précache
        registerType: 'autoUpdate',
        injectRegister: 'script-defer',
        // <link rel="manifest" crossorigin="use-credentials"> : Android envoie alors le cookie Access.
        useCredentials: true,
        includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'La Popote',
          short_name: 'La Popote',
          description: 'Nos idées de recettes et le planning des repas',
          lang: 'fr',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: CREME,
          theme_color: CREME,
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          // Partage Android → formulaire d'ajout prérempli. GET pour éviter les soucis de redirection Access en POST.
          share_target: { action: '/ajouter', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        },
        devOptions: { enabled: true, type: 'module' }, // pour tester l'installation via `npm run dev:tunnel`
      }).map((p) => ({ ...p, applyToEnvironment: (env: { name: string }) => env.name === 'client' })), // pas dans le Worker
    ],
    server: { allowedHosts: ['.trycloudflare.com'] },
  }
})
