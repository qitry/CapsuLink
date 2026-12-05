import { serve } from '@hono/node-server'
import { createApp } from './app'
import { createDb } from './db/client'
import { runMigrations } from './db/migrate'
import { env, toAppConfig } from './env'
import { ensureStorageDirs } from './services/storage'

const config = toAppConfig(env)
const db = createDb()

await ensureStorageDirs(config)
await runMigrations(db)

const app = createApp({ db, config })

const server = serve(
  {
    fetch: app.fetch,
    hostname: env.HOST,
    port: env.PORT,
  },
  (info) => {
    console.warn(`CapsuLink API listening on http://${env.HOST}:${info.port}`)
    console.warn(`Public base URL: ${config.publicBaseUrl}`)
  },
)

const shutdown = () => {
  server.close()
  db.close()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
