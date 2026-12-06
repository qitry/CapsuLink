import type { Client } from '@libsql/client'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import type { AppConfig, Bindings } from './env'
import { errorHandler } from './middleware/error'
import { adminRoute } from './routes/admin'
import { configRoute, healthRoute } from './routes/config'
import { linksRoute } from './routes/links'
import { shortLinksRoute } from './routes/shortlinks'
import type { LinkCache } from './services/cache'

export interface AppDependencies {
  db: Client | null
  config: AppConfig
  cache: LinkCache
  kv?: KVNamespace
}

export function createApp({ db, config, cache, kv }: AppDependencies) {
  const app = new Hono<{ Bindings: Bindings }>()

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
      origin: config.corsOrigins.length > 0 ? config.corsOrigins : [config.publicBaseUrl],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
      maxAge: 86400,
    }),
  )

  app.onError(errorHandler)

  app.route('/api/health', healthRoute(db))
  app.route('/api/config', configRoute(config, db))
  app.route('/api/links', linksRoute(db, config, cache, kv))
  app.route('/api/admin', adminRoute(db, config, cache, kv))
  app.route('/s', shortLinksRoute(db, cache))

  app.all('/api/*', (context) =>
    context.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: 'API route not found',
        },
      },
      404,
    ),
  )

  app.notFound((context) =>
    context.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: 'Not found',
        },
      },
      404,
    ),
  )

  return app
}
