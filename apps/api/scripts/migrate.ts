import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createDb } from '../src/db/client'
import { runMigrations } from '../src/db/migrate'
import { env } from '../src/env'

if (env.LIBSQL_URL.startsWith('file:')) {
  const filePath = env.LIBSQL_URL.slice('file:'.length)
  await mkdir(dirname(resolve(filePath)), { recursive: true })
}

const db = createDb()

try {
  const applied = await runMigrations(db)
  console.warn(
    applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'No pending migrations',
  )
} finally {
  db.close()
}
