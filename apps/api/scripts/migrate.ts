import { loadEnvFile } from 'node:process'
import { resolve } from 'node:path'
import { createClient } from '@libsql/client/web'
import { runMigrations } from '../src/db/migrate'

try {
  loadEnvFile('.dev.vars')
} catch {
  // .dev.vars is optional when the environment is already populated.
}

const url = process.env.LIBSQL_URL?.trim()
const authToken = process.env.LIBSQL_AUTH_TOKEN?.trim() || undefined

if (!url) {
  console.error('LIBSQL_URL is required. Set it in .dev.vars or the environment.')
  process.exit(1)
}

const db = createClient(authToken ? { url, authToken } : { url })

try {
  const applied = await runMigrations(db, resolve('migrations'))
  console.warn(
    applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'No pending migrations',
  )
} finally {
  db.close()
}
