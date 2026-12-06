import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type Client } from '@libsql/client'
import { createApp } from '../src/app'
import { runMigrations } from '../src/db/migrate'
import type { AppConfig } from '../src/env'
import { MemoryLinkCache } from '../src/services/cache'

const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url))

class FakeKv {
  private readonly store = new Map<string, string>()

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, String(value))
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }
}

export interface TestContext {
  db: Client
  config: AppConfig
  cache: MemoryLinkCache
  app: ReturnType<typeof createApp>
  cleanup: () => Promise<void>
}

export async function createTestContext(
  overrides: Partial<AppConfig> = {},
  options: { migrate?: boolean; kv?: boolean } = {},
): Promise<TestContext> {
  const root = await mkdtemp(join(tmpdir(), 'capsulink-worker-test-'))
  const config: AppConfig = {
    publicBaseUrl: 'http://localhost:5173',
    corsOrigins: ['http://localhost:5173'],
    databaseUrl: 'http://test-db',
    databaseAuthToken: undefined,
    databaseConfigured: true,
    adminToken: undefined,
    authRequired: false,
    maxUrlLength: 2048,
    defaultCodeLength: 6,
    rateLimit: {
      enabled: false,
      windowMs: 60_000,
      max: 30,
    },
    ...overrides,
  }

  const db = createClient({ url: ':memory:' })
  if (options.migrate !== false) {
    await runMigrations(db, migrationsDir)
  }

  const cache = new MemoryLinkCache()
  const app = createApp({
    db: config.databaseConfigured ? db : null,
    config,
    cache,
    ...(options.kv === false ? {} : { kv: new FakeKv() as unknown as KVNamespace }),
  })

  return {
    db,
    config,
    cache,
    app,
    cleanup: async () => {
      db.close()
      await rm(root, { recursive: true, force: true })
    },
  }
}
