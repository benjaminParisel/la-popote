import { defineConfig } from 'vitest/config'

// Séparée de vite.config.ts : les tests tournent sous Node, sans le plugin Cloudflare.
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } })
