import type { Client, Row } from '@libsql/client'

export interface LinkRecord {
  id: string
  code: string
  targetUrl: string
  title: string
  interstitial: boolean
  expiresAt: string | null
  createdAt: string
  accessCount: number
  lastAccessedAt: string | null
}

export interface InsertLinkInput {
  id: string
  code: string
  targetUrl: string
  title: string
  interstitial: boolean
  expiresAt: string | null
}

function stringValue(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

function mapLink(row: Row): LinkRecord {
  return {
    id: stringValue(row.id),
    code: stringValue(row.code),
    targetUrl: stringValue(row.target_url),
    title: stringValue(row.title),
    interstitial: Number(row.interstitial) === 1,
    expiresAt: nullableString(row.expires_at),
    createdAt: stringValue(row.created_at),
    accessCount: Number(row.access_count ?? 0),
    lastAccessedAt: nullableString(row.last_accessed_at),
  }
}

const LINK_SELECT = `
  SELECT
    id, code, target_url, title, interstitial, expires_at, created_at,
    access_count, last_accessed_at
  FROM links
`

export async function findLinkByCode(db: Client, code: string): Promise<LinkRecord | null> {
  const result = await db.execute({
    sql: `${LINK_SELECT} WHERE code = ? LIMIT 1`,
    args: [code],
  })
  const row = result.rows[0]
  return row ? mapLink(row) : null
}

export async function codeExists(db: Client, code: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT 1 AS found FROM links WHERE code = ? LIMIT 1',
    args: [code],
  })
  return result.rows.length > 0
}

export async function insertLink(db: Client, input: InsertLinkInput): Promise<void> {
  await db.execute({
    sql: `
      INSERT INTO links (
        id, code, target_url, title, interstitial, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `,
    args: [
      input.id,
      input.code,
      input.targetUrl,
      input.title,
      input.interstitial ? 1 : 0,
      input.expiresAt,
    ],
  })
}

export async function findExpiredLinks(db: Client, now: string): Promise<Array<{ id: string }>> {
  const result = await db.execute({
    sql: 'SELECT id FROM links WHERE expires_at IS NOT NULL AND expires_at <= ?',
    args: [now],
  })
  return result.rows.map((row) => ({ id: stringValue(row.id) }))
}

export async function deleteLinkById(db: Client, id: string): Promise<void> {
  await db.execute({ sql: 'DELETE FROM links WHERE id = ?', args: [id] })
}
