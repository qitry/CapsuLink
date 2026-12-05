import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { access, mkdir, rename, rm } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { fileTypeFromFile } from 'file-type'
import { lookup } from 'mime-types'
import type { AppConfig } from '../env'
import { ApiError, FileTooLargeError } from '../lib/errors'

export interface StoredUpload {
  tempPath: string
  sha256: string
  size: number
}

export async function ensureStorageDirs(config: AppConfig): Promise<void> {
  await mkdir(config.dataDir, { recursive: true, mode: 0o700 })
  await mkdir(config.uploadDir, { recursive: true, mode: 0o700 })
  await mkdir(config.tmpDir, { recursive: true, mode: 0o700 })
}

export function sanitizeFileName(input: string): string {
  const raw = input.split(/[/\\]/).pop() ?? ''
  const base = [...raw]
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 0x20 && code !== 0x7f
    })
    .join('')
    .trim()

  const name = base || 'file'
  return name.slice(0, 200)
}

export async function detectMimeType(
  filePath: string,
  fileName: string,
  contentType: string,
): Promise<string> {
  const detected = await fileTypeFromFile(filePath)
  if (detected) {
    return detected.mime
  }

  const header = contentType.split(';')[0]?.trim().toLowerCase() ?? ''
  const extensionType = lookup(fileName)
  const byExtension = typeof extensionType === 'string' ? extensionType : ''

  if (header === 'text/html' || byExtension === 'text/html') {
    return 'text/html'
  }
  if (header === 'image/svg+xml' || byExtension === 'image/svg+xml') {
    return 'image/svg+xml'
  }
  if (header.startsWith('text/')) {
    return header
  }
  if (header === 'application/pdf' || header === 'application/json') {
    return header
  }
  if (byExtension) {
    return byExtension
  }

  return 'application/octet-stream'
}

export async function streamToTempFile(
  body: ReadableStream<Uint8Array> | null,
  config: AppConfig,
): Promise<StoredUpload> {
  if (!body) {
    throw new ApiError(400, 'EMPTY_FILE', '没有收到文件内容')
  }

  await ensureStorageDirs(config)
  const tempPath = resolve(config.tmpDir, `${randomUUID()}.upload`)
  const hash = createHash('sha256')
  let size = 0

  const meter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      size += chunk.length
      if (size > config.maxUploadBytes) {
        callback(new FileTooLargeError(config.maxUploadBytes))
        return
      }
      hash.update(chunk)
      callback(null, chunk)
    },
  })

  try {
    await pipeline(
      Readable.fromWeb(body as unknown as NodeReadableStream<Uint8Array>),
      meter,
      createWriteStream(tempPath, { mode: 0o600 }),
    )
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined)
    throw error
  }

  return {
    tempPath,
    sha256: hash.digest('hex'),
    size,
  }
}

export function storageKeyForSha(sha256: string): string {
  return `${sha256.slice(0, 2)}/${sha256}`
}

export async function moveToStorage(
  tempPath: string,
  sha256: string,
  config: AppConfig,
): Promise<{ storageKey: string; filePath: string }> {
  const storageKey = storageKeyForSha(sha256)
  const filePath = resolveStoragePath(config, storageKey)
  await mkdir(dirname(filePath), { recursive: true, mode: 0o700 })

  try {
    await access(filePath)
    await rm(tempPath, { force: true })
    return { storageKey, filePath }
  } catch {
    // File does not exist yet.
  }

  await rename(tempPath, filePath)
  return { storageKey, filePath }
}

export function resolveStoragePath(config: AppConfig, storageKey: string): string {
  const base = resolve(config.uploadDir)
  const target = resolve(base, storageKey)

  if (target !== base && !target.startsWith(`${base}${sep}`)) {
    throw new ApiError(500, 'INVALID_STORAGE_KEY', '文件存储路径无效')
  }

  return target
}

export async function removeStoredFile(config: AppConfig, storageKey: string): Promise<void> {
  await rm(resolveStoragePath(config, storageKey), { force: true })
}

export function contentDisposition(fileName: string, inline: boolean): string {
  const fallback =
    fileName
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\]/g, '_')
      .slice(0, 120) || 'download'
  return `${inline ? 'inline' : 'attachment'}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

export function isHtmlMime(mimeType: string | null): boolean {
  return mimeType === 'text/html'
}

export function isSvgMime(mimeType: string | null): boolean {
  return mimeType === 'image/svg+xml'
}

export function isImageMime(mimeType: string | null): boolean {
  return Boolean(mimeType?.startsWith('image/')) && !isSvgMime(mimeType)
}

export function isVideoMime(mimeType: string | null): boolean {
  return Boolean(mimeType?.startsWith('video/'))
}

export function isAudioMime(mimeType: string | null): boolean {
  return Boolean(mimeType?.startsWith('audio/'))
}

export function isInlineSafeMime(mimeType: string | null): boolean {
  return (
    isImageMime(mimeType) ||
    isVideoMime(mimeType) ||
    isAudioMime(mimeType) ||
    mimeType === 'text/plain'
  )
}
