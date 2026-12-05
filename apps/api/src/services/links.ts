import type { Client } from '@libsql/client'
import type { CreateUrlLinkInput, Link } from '@capsulink/shared'
import {
  codeExists,
  findLinkByCode,
  insertLink,
  type InsertLinkInput,
  type LinkRecord,
} from '../db/links'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { isExpired, normalizeExpiresAt, normalizeUrl, titleFromUrl } from './urls'
import { generateCode, isUniqueConstraintError, normalizeCode } from './codes'
import type { LinkCache } from './cache'

type LinkDraft = Omit<InsertLinkInput, 'id' | 'code'>

async function insertWithCode(
  db: Client,
  config: AppConfig,
  draft: LinkDraft,
  customCode: string | undefined,
): Promise<LinkRecord> {
  if (customCode) {
    const id = crypto.randomUUID()
    try {
      await insertLink(db, { ...draft, id, code: customCode })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(409, 'CODE_TAKEN', 'That code is taken. Try another.')
      }
      throw error
    }

    const record = await findLinkByCode(db, customCode)
    if (!record) {
      throw new ApiError(500, 'LINK_CREATE_FAILED', 'Could not create the link')
    }
    return record
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateCode(config.defaultCodeLength)
    if (await codeExists(db, code)) {
      continue
    }

    const id = crypto.randomUUID()
    try {
      await insertLink(db, { ...draft, id, code })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        continue
      }
      throw error
    }

    const record = await findLinkByCode(db, code)
    if (record) {
      return record
    }
  }

  throw new ApiError(500, 'CODE_GENERATION_FAILED', 'Could not generate a unique code')
}

export function toPublicLink(record: LinkRecord, config: AppConfig): Link {
  const shortPath = `/s/${record.code}`

  return {
    code: record.code,
    title: record.title,
    shortUrl: `${config.publicBaseUrl}${shortPath}`,
    shortPath,
    targetUrl: record.targetUrl,
    interstitial: record.interstitial,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
  }
}

export async function createUrlLink(
  db: Client,
  config: AppConfig,
  input: CreateUrlLinkInput,
  cache: LinkCache | null = null,
): Promise<Link> {
  const targetUrl = normalizeUrl(input.url, config.maxUrlLength)
  const expiresAt = normalizeExpiresAt(input.expiresAt)
  const customCode = normalizeCode(input.code)

  const record = await insertWithCode(
    db,
    config,
    {
      targetUrl,
      title: titleFromUrl(targetUrl),
      interstitial: input.interstitial,
      expiresAt,
    },
    customCode,
  )

  await cache?.put(record.code, record)
  return toPublicLink(record, config)
}

export async function getLinkRecord(
  db: Client,
  cache: LinkCache,
  code: string,
): Promise<LinkRecord | null> {
  const cached = await cache.get(code)
  if (cached) {
    return cached
  }
  if (await cache.getMiss(code)) {
    return null
  }

  const record = await findLinkByCode(db, code)
  if (!record) {
    await cache.putMiss(code)
    return null
  }

  await cache.put(code, record)
  return record
}

export async function getPublicLink(
  db: Client,
  cache: LinkCache,
  config: AppConfig,
  code: string,
): Promise<Link> {
  const record = await getLinkRecord(db, cache, code)
  if (!record) {
    throw new ApiError(404, 'NOT_FOUND', 'This CapsuLink does not exist')
  }
  if (isExpired(record.expiresAt)) {
    await cache.delete(code)
    throw new ApiError(410, 'EXPIRED', 'This CapsuLink has expired')
  }

  return toPublicLink(record, config)
}
