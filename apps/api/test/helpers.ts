import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type Client } from '@libsql/client'
import { runMigrations } from '../src/db/migrate'
import type { AppConfig } from '../src/env'

const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url))

export interface TestContext {
  db: Client
  config: AppConfig
  root: string
  cleanup: () => Promise<void>
}

export async function createTestContext(overrides: Partial<AppConfig> = {}): Promise<TestContext> {
  const root = await mkdtemp(join(tmpdir(), 'capsulink-test-'))
  const config: AppConfig = {
    nodeEnv: 'test',
    publicBaseUrl: 'http://localhost:3001',
    corsOrigins: ['http://localhost:5173'],
    dataDir: root,
    uploadDir: join(root, 'uploads'),
    tmpDir: join(root, 'tmp'),
    maxUploadBytes: 1024 * 1024,
    maxUrlLength: 2048,
    defaultCodeLength: 6,
    htmlScriptsEnabled: false,
    rateLimit: {
      enabled: false,
      windowMs: 60_000,
      max: 30,
    },
    trustProxy: false,
    ...overrides,
  }

  const db = createClient({ url: ':memory:' })
  await runMigrations(db, migrationsDir)

  return {
    db,
    config,
    root,
    cleanup: async () => {
      db.close()
      await rm(root, { recursive: true, force: true })
    },
  }
}

export const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)
