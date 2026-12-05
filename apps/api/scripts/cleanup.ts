import { loadEnvFile } from 'node:process'
import { createClient } from '@libsql/client/web'
import { deleteAccessesByLinkId } from '../src/db/analytics'
import { deleteLinkById, findExpiredLinks } from '../src/db/links'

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
  const expired = await findExpiredLinks(db, new Date().toISOString())
  for (const link of expired) {
    await deleteAccessesByLinkId(db, link.id)
    await deleteLinkById(db, link.id)
  }
  console.warn(`Cleanup complete: ${expired.length} expired links.`)
} finally {
  db.close()
}
