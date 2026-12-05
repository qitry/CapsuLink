import { serveStatic } from '@hono/node-server/serve-static'
import type { Client } from '@libsql/client'
import { APP_NAME } from '@capsulink/shared'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import type { AppConfig } from './env'
import { errorHandler } from './middleware/error'
import { configRoute } from './routes/config'
import { healthRoute } from './routes/health'
import { linksRoute } from './routes/links'
import { shortLinksRoute } from './routes/shortlinks'

export interface AppDependencies {
  db: Client
  config: AppConfig
}

export function createApp({ db, config }: AppDependencies) {
  const app = new Hono()

  app.use('*', logger())
  app.use(
    '*',
    secureHeaders({
      xFrameOptions: false,
      crossOriginResourcePolicy: false,
      crossOriginOpenerPolicy: false,
    }),
  )
  app.use(
    '/api/*',
    cors({
      origin: config.corsOrigins,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-File-Name'],
      maxAge: 86400,
    }),
  )

  app.onError(errorHandler)

  if (config.nodeEnv !== 'production') {
    app.get('/', (context) => context.json({ name: APP_NAME, status: 'ok' }))
  }

  app.route('/api/health', healthRoute(db))
  app.route('/api/config', configRoute(config))
  app.route('/api/links', linksRoute(db, config))
  app.route('/s', shortLinksRoute(db, config))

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

  if (config.nodeEnv === 'production') {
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
