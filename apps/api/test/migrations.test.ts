import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'
import { describe, expect, it } from 'vite-plus/test'
import { MIGRATIONS, isDatabaseMigrated, runWorkerMigrations } from '../src/db/migrations'

const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url))

function normalize(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim()
}

describe('Worker migrations', () => {
  it('keeps the Worker migration SQL in sync with the migration files', async () => {
    for (const migration of MIGRATIONS) {
      const file = await readFile(resolve(migrationsDir, migration.id), 'utf8')
      expect(normalize(migration.sql)).toBe(normalize(file))
    }
  })

  it('runs migrations, detects the migrated state, and is idempotent', async () => {
    const db = createClient({ url: ':memory:' })
    try {
      expect(await isDatabaseMigrated(db)).toBe(false)

      const applied = await runWorkerMigrations(db)
      expect(applied).toEqual(MIGRATIONS.map((migration) => migration.id))
      expect(await isDatabaseMigrated(db)).toBe(true)

      const again = await runWorkerMigrations(db)
      expect(again).toEqual([])

      const linkColumns = await db.execute('PRAGMA table_info(links)')
      expect(linkColumns.rows.map((row) => row.name)).toEqual(
        expect.arrayContaining(['code', 'target_url', 'interstitial', 'expires_at']),
      )
    } finally {
      db.close()
    }
  })
})
