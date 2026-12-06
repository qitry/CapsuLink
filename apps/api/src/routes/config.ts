import type { Client } from '@libsql/client'
import { Hono } from 'hono'
import type { AppConfig } from '../env'
import { isDatabaseMigrated } from '../db/migrations'

export function configRoute(config: AppConfig, db: Client | null) {
  const route = new Hono()

  route.get('/', async (context) => {
    const databaseMigrated = db ? await isDatabaseMigrated(db) : false
    return context.json({
      publicBaseUrl: config.publicBaseUrl,
      maxUrlLength: config.maxUrlLength,
      defaultCodeLength: config.defaultCodeLength,
      databaseConfigured: config.databaseConfigured,
      databaseMigrated,
      authRequired: config.authRequired,
    })
  })

  return route
}

export function healthRoute(db: Client | null) {
  const route = new Hono()

  route.get('/', async (context) => {
    const timestamp = new Date().toISOString()

    if (!db) {
      return context.json(
        {
          ok: false,
          db: 'error',
          version: '0.3.0',
          timestamp,
        },
        503,
      )
    }

    try {
      await db.execute('SELECT 1')
      return context.json({
        ok: true,
        db: 'ok',
        version: '0.3.0',
        timestamp,
      })
    } catch {
      return context.json(
        {
          ok: false,
          db: 'error',
          version: '0.3.0',
          timestamp,
        },
        503,
      )
    }
  })

  return route
}
