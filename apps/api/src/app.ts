import type { Client } from '@libsql/client'
import { serveStatic } from '@hono/node-server/serve-static'
import { APP_NAME } from '@capsulink/shared'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { env } from './env'
import { errorHandler } from './middleware/error'
import { healthRoute } from './routes/health'

export interface AppDependencies {
  db: Client
}

export function createApp({ db }: AppDependencies) {
  const app = new Hono()

  app.use('*', logger())
  app.use('*', secureHeaders())
  app.use(
    '*',
    bodyLimit({
      maxSize: 1024 * 1024,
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
  )
  app.use(
    '/api/*',
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    }),
  )

  app.onError(errorHandler)

  if (env.NODE_ENV !== 'production') {
    app.get('/', (context) => context.json({ name: APP_NAME, status: 'ok' }))
  }

  app.route('/api/health', healthRoute(db))
  app.all('/api/*', (context) =>
    context.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: '接口不存在',
        },
      },
      404,
    ),
  )

  if (env.NODE_ENV === 'production') {
    app.use('/*', serveStatic({ root: './web' }))
    app.get('*', serveStatic({ path: './web/index.html' }))
  }

  app.notFound((context) =>
    context.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: '接口不存在',
        },
      },
      404,
    ),
  )

  return app
}
