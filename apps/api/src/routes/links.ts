import type { Client } from '@libsql/client'
import { CreateFileLinkOptionsSchema, CreateUrlLinkInputSchema } from '@capsulink/shared'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { rateLimit } from '../middleware/rateLimit'
import { createFileLink, createUrlLink, getPublicLink } from '../services/links'

export function linksRoute(db: Client, config: AppConfig) {
  const route = new Hono()

  route.use('/url', rateLimit(config))
  route.use('/file', rateLimit(config))

  route.post(
    '/url',
    bodyLimit({
      maxSize: 64 * 1024,
      onError: (context) =>
        context.json(
          {
            error: {
              code: 'PAYLOAD_TOO_LARGE',
              message: '请求体过大',
            },
          },
          413,
        ),
    }),
    async (context) => {
      let payload: unknown
      try {
        payload = await context.req.json()
      } catch {
        throw new ApiError(400, 'INVALID_JSON', '请求体必须是 JSON')
      }

      const input = CreateUrlLinkInputSchema.parse(payload)
      const link = await createUrlLink(db, config, input)
      return context.json({ link }, 201)
    },
  )

  route.post('/file', async (context) => {
    const options = CreateFileLinkOptionsSchema.parse(context.req.query())
    const rawName = context.req.header('x-file-name')

    if (!rawName) {
      throw new ApiError(400, 'MISSING_FILE_NAME', '缺少文件名')
    }

    let fileName: string
    try {
      fileName = decodeURIComponent(rawName)
    } catch {
      throw new ApiError(400, 'INVALID_FILE_NAME', '文件名格式不正确')
    }

    const contentLength = Number(context.req.header('content-length') ?? '0')
    if (Number.isFinite(contentLength) && contentLength > config.maxUploadBytes) {
      throw new ApiError(413, 'FILE_TOO_LARGE', '文件超过大小限制')
    }

    const link = await createFileLink(db, config, {
      body: context.req.raw.body,
      fileName,
      contentType: context.req.header('content-type') ?? 'application/octet-stream',
      options,
    })

    return context.json({ link }, 201)
  })

  route.get('/:code', async (context) => {
    const link = await getPublicLink(db, context.req.param('code'), config)
    return context.json({ link })
  })

  return route
}
