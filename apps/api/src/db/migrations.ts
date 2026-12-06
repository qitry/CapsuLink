import type { Client } from '@libsql/client'

export interface Migration {
  id: string
  sql: string
}

export const MIGRATIONS: Migration[] = [
  {
    id: '0001_init.sql',
    sql: `
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      INSERT OR IGNORE INTO app_meta (key, value) VALUES ('initialized_at', datetime('now'));
    `,
  },
  {
    id: '0002_links.sql',
    sql: `
      CREATE TABLE IF NOT EXISTS links (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL COLLATE BINARY UNIQUE,
        target_url TEXT NOT NULL,
        title TEXT NOT NULL,
        interstitial INTEGER NOT NULL DEFAULT 0 CHECK (interstitial IN (0, 1)),
        expires_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        access_count INTEGER NOT NULL DEFAULT 0,
        last_accessed_at TEXT,
        CHECK (length(code) BETWEEN 4 AND 32)
      );

      CREATE INDEX IF NOT EXISTS idx_links_expires_at ON links(expires_at);
      CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at DESC);
    `,
  },
  {
    id: '0003_accesses.sql',
    sql: `
      CREATE TABLE IF NOT EXISTS accesses (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        code TEXT NOT NULL,
        accessed_at TEXT NOT NULL,
        path TEXT,
        country TEXT,
        region TEXT,
        city TEXT,
        colo TEXT,
        timezone TEXT,
        continent TEXT,
        latitude REAL,
        longitude REAL,
        asn INTEGER,
        as_organization TEXT,
        referrer TEXT,
        referrer_host TEXT,
        browser TEXT,
        browser_version TEXT,
        os TEXT,
        os_version TEXT,
        device_type TEXT,
        user_agent TEXT,
        visitor_hash TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_accesses_time ON accesses(accessed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_accesses_link_time ON accesses(link_id, accessed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_accesses_country ON accesses(country);
      CREATE INDEX IF NOT EXISTS idx_accesses_visitor ON accesses(visitor_hash);
    `,
  },
]

export const REQUIRED_MIGRATIONS = MIGRATIONS.map((migration) => migration.id)

export async function isDatabaseMigrated(db: Client): Promise<boolean> {
  try {
    const placeholders = REQUIRED_MIGRATIONS.map(() => '?').join(', ')
    const result = await db.execute({
      sql: `SELECT id FROM _migrations WHERE id IN (${placeholders})`,
      args: REQUIRED_MIGRATIONS,
    })
    return result.rows.length === REQUIRED_MIGRATIONS.length
  } catch {
    return false
  }
}

export async function runWorkerMigrations(db: Client): Promise<string[]> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  const applied = new Set(
    (await db.execute('SELECT id FROM _migrations')).rows.map((row) => String(row.id)),
  )
  const appliedNow: string[] = []

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) {
      continue
    }

    const transaction = await db.transaction('write')
    try {
      await transaction.executeMultiple(migration.sql)
      await transaction.execute({
        sql: 'INSERT INTO _migrations (id) VALUES (?)',
        args: [migration.id],
      })
      await transaction.commit()
      appliedNow.push(migration.id)
    } catch (error) {
      await transaction.rollback()
      throw error
    }
  }

  return appliedNow
}
