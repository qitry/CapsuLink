import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createClient, type Client } from '@libsql/client'
import { env } from '../env'

export function createDb(url = env.LIBSQL_URL): Client {
  if (url.startsWith('file:')) {
    const filePath = url.slice('file:'.length)
    if (filePath !== ':memory:') {
      mkdirSync(dirname(filePath), { recursive: true })
    }
  }

  const config: Parameters<typeof createClient>[0] = { url }

  if (env.LIBSQL_AUTH_TOKEN) {
    config.authToken = env.LIBSQL_AUTH_TOKEN
  }
  if (env.LIBSQL_SYNC_URL) {
    config.syncUrl = env.LIBSQL_SYNC_URL
    config.syncInterval = 60
  }

  return createClient(config)
}
