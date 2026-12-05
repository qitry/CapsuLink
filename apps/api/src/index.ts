import { serve } from '@hono/node-server'
import { createApp } from './app'
import { createDb } from './db/client'
import { runMigrations } from './db/migrate'
import { env } from './env'

const db = createDb()
await runMigrations(db)

const app = createApp({ db })

const server = serve(
  {
    fetch: app.fetch,
    hostname: env.HOST,
    port: env.PORT,
  },
  (info) => {
    console.warn(`CapsuLink API listening on http://${env.HOST}:${info.port}`)
  },
)

const shutdown = () => {
  server.close()
  db.close()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
