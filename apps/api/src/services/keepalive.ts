import type { Client } from '@libsql/client'

export interface KeepAliveResult {
  previous: string | null
  current: string
}

/**
 * Performs one read and one write against Turso.
 *
 * Turso can archive inactive databases. A weekly Cron Trigger keeps the
 * database active without touching user data.
 */
export async function runKeepAlive(db: Client): Promise<KeepAliveResult> {
  const previousResult = await db.execute({
    sql: "SELECT value FROM app_meta WHERE key = 'last_keepalive_at' LIMIT 1",
    args: [],
  })
  const previousValue = previousResult.rows[0]?.value
  const previous = typeof previousValue === 'string' ? previousValue : null
  const current = new Date().toISOString()

  await db.execute({
    sql: `
      INSERT INTO app_meta (key, value)
      VALUES ('last_keepalive_at', ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `,
    args: [current],
  })

  return { previous, current }
}
