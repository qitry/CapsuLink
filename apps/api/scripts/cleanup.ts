import { readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  countLinksForFile,
  deleteFileById,
  deleteLinkById,
  findExpiredLinks,
  findOrphanFiles,
} from '../src/db/links'
import { createDb } from '../src/db/client'
import { env, toAppConfig } from '../src/env'
import { ensureStorageDirs, removeStoredFile } from '../src/services/storage'

const config = toAppConfig(env)
const db = createDb()

try {
  await ensureStorageDirs(config)

  const expired = await findExpiredLinks(db, new Date().toISOString())

  for (const link of expired) {
    await deleteLinkById(db, link.id)
  }

  let deletedFiles = 0
  const orphanFiles = await findOrphanFiles(db)

  for (const file of orphanFiles) {
    if ((await countLinksForFile(db, file.id)) > 0) {
      continue
    }
    await removeStoredFile(config, file.storageKey)
    await deleteFileById(db, file.id)
    deletedFiles += 1
  }

  let deletedTempFiles = 0
  const tempEntries = await readdir(config.tmpDir).catch(() => [])
  const cutoff = Date.now() - 24 * 60 * 60 * 1000

  for (const entry of tempEntries) {
    const path = join(config.tmpDir, entry)
    const info = await stat(path).catch(() => null)
    if (info?.isFile() && info.mtimeMs < cutoff) {
      await rm(path, { force: true })
      deletedTempFiles += 1
    }
  }

  console.warn(
    `Cleanup complete: ${expired.length} expired links, ${deletedFiles} files, ${deletedTempFiles} temp files.`,
  )
} finally {
  db.close()
}
