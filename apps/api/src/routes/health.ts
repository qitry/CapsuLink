import type { Client } from '@libsql/client'
import { APP_VERSION, HealthResponseSchema } from '@capsulink/shared'
import { Hono } from 'hono'

export function healthRoute(db: Client) {
  const route = new Hono()

  route.get('/', async (context) => {
    const timestamp = new Date().toISOString()

    try {
      await db.execute('SELECT 1')
      return context.json(
        HealthResponseSchema.parse({
          ok: true,
          db: 'ok',
          version: APP_VERSION,
          timestamp,
        }),
      )
    } catch (error) {
      console.error('Health check failed', error)
      return context.json(
        {
          ok: false,
          db: 'error',
          version: APP_VERSION,
          timestamp,
        },
        503,
      )
    }
  })

  return route
}
