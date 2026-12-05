import type { Client, Row } from '@libsql/client'

export interface LinkRecord {
  id: string
  code: string
  kind: 'url' | 'file'
  targetUrl: string | null
  fileId: string | null
  title: string
  interstitial: boolean
  expiresAt: string | null
  createdAt: string
  updatedAt: string
  accessCount: number
  lastAccessedAt: string | null
  storageKey: string | null
  mimeType: string | null
  size: number | null
}

export interface FileRecord {
  id: string
  sha256: string
  storageKey: string
  mimeType: string
  size: number
}

export interface InsertLinkInput {
  id: string
  code: string
  kind: 'url' | 'file'
  targetUrl: string | null
  fileId: string | null
  title: string
  interstitial: boolean
  expiresAt: string | null
}

export interface InsertFileInput {
  id: string
  sha256: string
  storageKey: string
  mimeType: string
  size: number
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
    kind: row.kind === 'file' ? 'file' : 'url',
    targetUrl: nullableString(row.target_url),
    fileId: nullableString(row.file_id),
    title: stringValue(row.title),
    interstitial: Number(row.interstitial) === 1,
    expiresAt: nullableString(row.expires_at),
    createdAt: stringValue(row.created_at),
    updatedAt: stringValue(row.updated_at),
    accessCount: Number(row.access_count ?? 0),
    lastAccessedAt: nullableString(row.last_accessed_at),
    storageKey: nullableString(row.storage_key),
    mimeType: nullableString(row.mime_type),
    size: row.size === null || row.size === undefined ? null : Number(row.size),
  }
}

function mapFile(row: Row): FileRecord {
  return {
    id: stringValue(row.id),
    sha256: stringValue(row.sha256),
    storageKey: stringValue(row.storage_key),
    mimeType: stringValue(row.mime_type),
    size: Number(row.size ?? 0),
  }
}

const LINK_SELECT = `
  SELECT
    l.id,
    l.code,
    l.kind,
    l.target_url,
    l.file_id,
    l.title,
    l.interstitial,
    l.expires_at,
    l.created_at,
    l.updated_at,
    l.access_count,
    l.last_accessed_at,
    f.storage_key,
    f.mime_type,
    f.size
  FROM links l
  LEFT JOIN files f ON f.id = l.file_id
`

export async function findLinkByCode(db: Client, code: string): Promise<LinkRecord | null> {
  const result = await db.execute({
    sql: `${LINK_SELECT} WHERE l.code = ? LIMIT 1`,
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
        id, code, kind, target_url, file_id, title, interstitial, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    args: [
      input.id,
      input.code,
      input.kind,
      input.targetUrl,
      input.fileId,
      input.title,
      input.interstitial ? 1 : 0,
      input.expiresAt,
    ],
  })
}

export async function findFileBySha(db: Client, sha256: string): Promise<FileRecord | null> {
  const result = await db.execute({
    sql: 'SELECT id, sha256, storage_key, mime_type, size FROM files WHERE sha256 = ? LIMIT 1',
    args: [sha256],
  })
  const row = result.rows[0]
  return row ? mapFile(row) : null
}

export async function insertFile(db: Client, input: InsertFileInput): Promise<FileRecord> {
  await db.execute({
    sql: `
      INSERT OR IGNORE INTO files (id, sha256, storage_key, mime_type, size)
      VALUES (?, ?, ?, ?, ?)
    `,
    args: [input.id, input.sha256, input.storageKey, input.mimeType, input.size],
  })

  const file = await findFileBySha(db, input.sha256)
  if (!file) {
    throw new Error('File record was not persisted')
  }
  return file
}

export async function incrementAccess(db: Client, code: string): Promise<void> {
  await db.execute({
    sql: `
      UPDATE links
      SET access_count = access_count + 1, last_accessed_at = ?
      WHERE code = ?
    `,
    args: [new Date().toISOString(), code],
  })
}

export async function findExpiredLinks(
  db: Client,
  now: string,
): Promise<Array<{ id: string; fileId: string | null }>> {
  const result = await db.execute({
    sql: 'SELECT id, file_id FROM links WHERE expires_at IS NOT NULL AND expires_at <= ?',
    args: [now],
  })
  return result.rows.map((row) => ({
    id: stringValue(row.id),
    fileId: nullableString(row.file_id),
  }))
}

export async function deleteLinkById(db: Client, id: string): Promise<void> {
  await db.execute({ sql: 'DELETE FROM links WHERE id = ?', args: [id] })
}

export async function countLinksForFile(db: Client, fileId: string): Promise<number> {
  const result = await db.execute({
    sql: 'SELECT COUNT(*) AS count FROM links WHERE file_id = ?',
    args: [fileId],
  })
  return Number(result.rows[0]?.count ?? 0)
}

export async function findOrphanFiles(db: Client): Promise<FileRecord[]> {
  const result = await db.execute(`
    SELECT f.id, f.sha256, f.storage_key, f.mime_type, f.size
    FROM files f
    LEFT JOIN links l ON l.file_id = f.id
    WHERE l.id IS NULL
  `)
  return result.rows.map(mapFile)
}

export async function deleteFileById(db: Client, id: string): Promise<void> {
  await db.execute({ sql: 'DELETE FROM files WHERE id = ?', args: [id] })
}
