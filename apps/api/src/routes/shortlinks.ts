import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import type { Client } from '@libsql/client'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { findLinkByCode, type LinkRecord } from '../db/links'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { recordAccess } from '../services/links'
import {
  contentDisposition,
  isAudioMime,
  isHtmlMime,
  isImageMime,
  isInlineSafeMime,
  isSvgMime,
  isVideoMime,
  resolveStoragePath,
} from '../services/storage'
import { isExpired } from '../services/urls'
import { pageHeaders } from '../views/layout'
import {
  renderExpiredPage,
  renderFilePage,
  renderInterstitialPage,
  renderNotFoundPage,
} from '../views/pages'

type ServeMode = 'auto' | 'attachment'

function htmlCsp(allowScripts: boolean): string {
  const directives = [
    ...(allowScripts ? ['sandbox allow-scripts'] : []),
    "default-src 'none'",
    'img-src data: https:',
    'media-src data: https:',
    "style-src 'unsafe-inline' https:",
    'font-src data: https:',
  ]

  if (allowScripts) {
    directives.push("script-src 'unsafe-inline' https:", 'connect-src https:')
  } else {
    directives.push(
      "frame-ancestors 'self'",
      "form-action 'none'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-src 'none'",
    )
  }

  return directives.join('; ')
}

function svgCsp(): string {
  return "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"
}

function redirect(context: Context, target: string): Response {
  context.header('Cache-Control', 'no-store')
  context.header('Referrer-Policy', 'no-referrer')
  return context.redirect(target, 302)
}

async function loadRecord(db: Client, code: string): Promise<LinkRecord | null> {
  return findLinkByCode(db, code)
}

function notFound(context: Context) {
  return context.html(renderNotFoundPage(), 404, pageHeaders)
}

function expired(context: Context) {
  return context.html(renderExpiredPage(), 410, pageHeaders)
}

function parseRange(header: string, size: number): { start: number; end: number } | null {
  if (!header.startsWith('bytes=')) {
    return null
  }

  const [range] = header.slice('bytes='.length).split(',')
  if (!range) {
    return null
  }

  const [startValue, endValue] = range.split('-')
  if (startValue === undefined || endValue === undefined) {
    return null
  }

  if (startValue === '') {
    const suffix = Number(endValue)
    if (!Number.isInteger(suffix) || suffix <= 0) {
      return null
    }
    return { start: Math.max(size - suffix, 0), end: size - 1 }
  }

  const start = Number(startValue)
  const end = endValue === '' ? size - 1 : Number(endValue)

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= size ||
    end < start
  ) {
    return null
  }

  return { start, end: Math.min(end, size - 1) }
}

async function serveRecordFile(
  context: Context,
  record: LinkRecord,
  config: AppConfig,
  mode: ServeMode,
): Promise<Response> {
  if (!record.storageKey) {
    throw new ApiError(404, 'FILE_MISSING', '文件不可用')
  }

  const filePath = resolveStoragePath(config, record.storageKey)
  const fileStat = await stat(filePath).catch(() => null)

  if (!fileStat?.isFile()) {
    throw new ApiError(404, 'FILE_MISSING', '文件不可用')
  }

  const mimeType = record.mimeType ?? 'application/octet-stream'
  const isHtml = isHtmlMime(mimeType)
  const isSvg = isSvgMime(mimeType)
  const inline = mode === 'auto' && (isInlineSafeMime(mimeType) || isHtml || isSvg)
  const headers = new Headers({
    'Content-Type': isHtml ? 'text/html; charset=utf-8' : mimeType,
    'Content-Disposition': contentDisposition(record.title, inline),
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  })

  if (isHtml) {
    headers.set('Content-Security-Policy', htmlCsp(config.htmlScriptsEnabled))
  } else if (isSvg) {
    headers.set('Content-Security-Policy', svgCsp())
  }

  if (!isHtml && !isSvg) {
    headers.set('Accept-Ranges', 'bytes')
  }

  let status = 200
  let start: number | undefined
  let end: number | undefined

  if (!isHtml && !isSvg) {
    const rangeHeader = context.req.header('range')
    if (rangeHeader) {
      const range = parseRange(rangeHeader, fileStat.size)
      if (!range) {
        headers.set('Content-Range', `bytes */${fileStat.size}`)
        return new Response(null, { status: 416, headers })
      }
      start = range.start
      end = range.end
      status = 206
      headers.set('Content-Range', `bytes ${start}-${end}/${fileStat.size}`)
      headers.set('Content-Length', String(end - start + 1))
    } else {
      headers.set('Content-Length', String(fileStat.size))
    }
  } else {
    headers.set('Content-Length', String(fileStat.size))
  }

  if (context.req.method === 'HEAD') {
    return new Response(null, { status, headers })
  }

  const stream = createReadStream(filePath, {
    ...(start === undefined ? {} : { start }),
    ...(end === undefined ? {} : { end }),
  })

  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status,
    headers,
  })
}

function fileLooksPreviewable(mimeType: string | null): boolean {
  return (
    isImageMime(mimeType) ||
    isVideoMime(mimeType) ||
    isAudioMime(mimeType) ||
    isHtmlMime(mimeType) ||
    isSvgMime(mimeType)
  )
}

export function shortLinksRoute(db: Client, config: AppConfig) {
  const route = new Hono()

  route.get('/:code', async (context) => {
    const code = context.req.param('code')
    const record = await loadRecord(db, code)

    if (!record) {
      return notFound(context)
    }
    if (isExpired(record.expiresAt)) {
      return expired(context)
    }

    recordAccess(db, code)

    if (record.kind === 'url') {
      if (!record.targetUrl) {
        return notFound(context)
      }
      if (record.interstitial) {
        return context.html(renderInterstitialPage(record), 200, pageHeaders)
      }
      return redirect(context, record.targetUrl)
    }

    if (record.interstitial) {
      return context.html(renderFilePage(record, config), 200, pageHeaders)
    }

    if (fileLooksPreviewable(record.mimeType)) {
      return serveRecordFile(context, record, config, 'auto')
    }

    return serveRecordFile(context, record, config, 'attachment')
  })

  route.get('/:code/go', async (context) => {
    const code = context.req.param('code')
    const record = await loadRecord(db, code)

    if (!record) {
      return notFound(context)
    }
    if (isExpired(record.expiresAt)) {
      return expired(context)
    }

    recordAccess(db, code)

    if (record.kind === 'url' && record.targetUrl) {
      return redirect(context, record.targetUrl)
    }

    return context.redirect(`/s/${record.code}`, 302)
  })

  route.get('/:code/raw', async (context) => {
    const code = context.req.param('code')
    const record = await loadRecord(db, code)

    if (!record) {
      return notFound(context)
    }
    if (isExpired(record.expiresAt)) {
      return expired(context)
    }
    if (record.kind !== 'file') {
      return notFound(context)
    }

    const download = context.req.query('download') === '1'
    return serveRecordFile(context, record, config, download ? 'attachment' : 'auto')
  })

  route.get('/:code/download', async (context) => {
    const code = context.req.param('code')
    const record = await loadRecord(db, code)

    if (!record) {
      return notFound(context)
    }
    if (isExpired(record.expiresAt)) {
      return expired(context)
    }
    if (record.kind !== 'file') {
      return notFound(context)
    }

    return serveRecordFile(context, record, config, 'attachment')
  })

  return route
}
