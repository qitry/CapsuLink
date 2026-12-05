import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Client } from '@libsql/client'

export async function runMigrations(
  db: Client,
  migrationsDir = resolve(process.cwd(), 'migrations'),
): Promise<string[]> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  const applied = new Set(
    (await db.execute('SELECT id FROM _migrations')).rows.map((row) => String(row.id)),
  )
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort((left, right) => left.localeCompare(right))

  const appliedNow: string[] = []

  for (const file of files) {
    if (applied.has(file)) {
      continue
    }

    const sql = await readFile(resolve(migrationsDir, file), 'utf8')
    const transaction = await db.transaction('write')

    try {
      await transaction.executeMultiple(sql)
      await transaction.execute({
        sql: 'INSERT INTO _migrations (id) VALUES (?)',
        args: [file],
      })
      await transaction.commit()
      appliedNow.push(file)
    } catch (error) {
      await transaction.rollback()
      throw error
    }
  }

  return appliedNow
}
