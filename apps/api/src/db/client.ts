import { createClient, type Client } from '@libsql/client/web'
import type { AppConfig } from '../env'

let cached: { key: string; client: Client } | null = null

export function createDb(url: string, authToken?: string): Client {
  const config: Parameters<typeof createClient>[0] = { url }
  if (authToken) {
    config.authToken = authToken
  }
  return createClient(config)
}

export function getDb(config: AppConfig): Client | null {
  if (!config.databaseConfigured) {
    return null
  }

  const key = `${config.databaseUrl}|${config.databaseAuthToken ?? ''}`
  if (!cached || cached.key !== key) {
    cached = {
      key,
      client: createDb(config.databaseUrl, config.databaseAuthToken),
    }
  }

  return cached.client
}
