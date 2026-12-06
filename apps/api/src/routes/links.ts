import type { Client } from '@libsql/client'
import { CreateUrlLinkInputSchema } from '@capsulink/shared'
import { Hono } from 'hono'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { requireAdmin } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import type { LinkCache } from '../services/cache'
import { createUrlLink, getPublicLink } from '../services/links'

function requireDb(db: Client | null): Client {
  if (!db) {
    throw new ApiError(503, 'DATABASE_NOT_CONFIGURED', 'Database is not configured')
  }
  return db
}

export function linksRoute(
  db: Client | null,
  config: AppConfig,
  cache: LinkCache,
  kv?: KVNamespace,
) {
  const route = new Hono()

  route.use('*', requireAdmin(config))
  route.use('/url', rateLimit(config, kv))

  route.post('/url', async (context) => {
    const client = requireDb(db)
    const input = CreateUrlLinkInputSchema.parse(await context.req.json())
    const link = await createUrlLink(client, config, input, cache)
    return context.json({ link }, 201)
  })

  route.get('/:code', async (context) => {
    const client = requireDb(db)
    const link = await getPublicLink(client, cache, config, context.req.param('code'))
    return context.json({ link })
  })

  return route
}
