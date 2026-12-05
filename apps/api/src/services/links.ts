import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import type { Client } from '@libsql/client'
import type { CreateFileLinkOptions, CreateUrlLinkInput, Link } from '@capsulink/shared'
import {
  codeExists,
  findLinkByCode,
  incrementAccess,
  insertFile,
  insertLink,
  type InsertLinkInput,
  type LinkRecord,
} from '../db/links'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { generateCode, isUniqueConstraintError, normalizeCode } from './codes'
import { detectMimeType, moveToStorage, sanitizeFileName, streamToTempFile } from './storage'
import { isExpired, normalizeExpiresAt, normalizeUrl, titleFromUrl } from './urls'

type LinkDraft = Omit<InsertLinkInput, 'id' | 'code'>

async function insertWithCode(
  db: Client,
  config: AppConfig,
  draft: LinkDraft,
  customCode: string | undefined,
): Promise<LinkRecord> {
  if (customCode) {
    const id = randomUUID()
    try {
      await insertLink(db, { ...draft, id, code: customCode })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(409, 'CODE_TAKEN', '这个短码已被占用，换一个试试')
      }
      throw error
    }

    const record = await findLinkByCode(db, customCode)
    if (!record) {
      throw new ApiError(500, 'LINK_CREATE_FAILED', '短链创建失败，请重试')
    }
    return record
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateCode(config.defaultCodeLength)
    if (await codeExists(db, code)) {
      continue
    }

    const id = randomUUID()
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

  throw new ApiError(500, 'CODE_GENERATION_FAILED', '短码生成失败，请重试')
}

export function toPublicLink(record: LinkRecord, config: AppConfig): Link {
  const shortPath = `/s/${record.code}`

  return {
    code: record.code,
    kind: record.kind,
    title: record.title,
    shortUrl: `${config.publicBaseUrl}${shortPath}`,
    shortPath,
    targetUrl: record.kind === 'url' ? record.targetUrl : null,
    mimeType: record.mimeType,
    fileName: record.kind === 'file' ? record.title : null,
    size: record.size,
    interstitial: record.interstitial,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
  }
}

export async function createUrlLink(
  db: Client,
  config: AppConfig,
  input: CreateUrlLinkInput,
): Promise<Link> {
  const targetUrl = normalizeUrl(input.url, config.maxUrlLength)
  const expiresAt = normalizeExpiresAt(input.expiresAt)
  const customCode = normalizeCode(input.code)

  const record = await insertWithCode(
    db,
    config,
    {
      kind: 'url',
      targetUrl,
      fileId: null,
      title: titleFromUrl(targetUrl),
      interstitial: input.interstitial,
      expiresAt,
    },
    customCode,
  )

  return toPublicLink(record, config)
}

export interface CreateFileLinkParams {
  body: ReadableStream<Uint8Array> | null
  fileName: string
  contentType: string
  options: CreateFileLinkOptions
}

export async function createFileLink(
  db: Client,
  config: AppConfig,
  params: CreateFileLinkParams,
): Promise<Link> {
  const fileName = sanitizeFileName(params.fileName)
  const expiresAt = normalizeExpiresAt(params.options.expiresAt)
  const customCode = normalizeCode(params.options.code)
  const upload = await streamToTempFile(params.body, config)

  try {
    const mimeType = await detectMimeType(upload.tempPath, fileName, params.contentType)
    const moved = await moveToStorage(upload.tempPath, upload.sha256, config)
    const file = await insertFile(db, {
      id: randomUUID(),
      sha256: upload.sha256,
      storageKey: moved.storageKey,
      mimeType,
      size: upload.size,
    })

    const record = await insertWithCode(
      db,
      config,
      {
        kind: 'file',
        targetUrl: null,
        fileId: file.id,
        title: fileName,
        interstitial: params.options.interstitial,
        expiresAt,
      },
      customCode,
    )

    return toPublicLink(record, config)
  } finally {
    await rm(upload.tempPath, { force: true }).catch(() => undefined)
  }
}

export async function getPublicLink(db: Client, code: string, config: AppConfig): Promise<Link> {
  const record = await findLinkByCode(db, code)
  if (!record) {
    throw new ApiError(404, 'NOT_FOUND', '这个 CapsuLink 不存在')
  }
  if (isExpired(record.expiresAt)) {
    throw new ApiError(410, 'EXPIRED', '这个 CapsuLink 已过期')
  }

  return toPublicLink(record, config)
}

export function recordAccess(db: Client, code: string): void {
  void incrementAccess(db, code).catch(() => undefined)
}
