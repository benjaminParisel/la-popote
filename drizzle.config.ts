import { defineConfig } from 'drizzle-kit'

// Par défaut : base locale `turso dev`. Pour la prod, passer DB_URL et DB_TOKEN explicitement (voir README).
export default defineConfig({
  dialect: 'turso',
  schema: './src/worker/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DB_URL ?? 'http://127.0.0.1:8080',
    authToken: process.env.DB_TOKEN,
  },
})
