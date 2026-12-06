import type { Client } from '@libsql/client'
import { type AdminLink, type AnalyticsResponse } from '@capsulink/shared'
import { Hono } from 'hono'
import { runWorkerMigrations } from '../db/migrations'
import { deleteLinkById, findLinkByCode } from '../db/links'
import {
  deleteAccessesByLinkId,
  getAnalyticsSummary,
  getByBrowser,
  getByCity,
  getByCountry,
  getByDay,
  getByDevice,
  getByHour,
  getByLink,
  getByOs,
  getByReferrer,
  getByRegion,
  listAdminLinks,
  listRecentAccesses,
} from '../db/analytics'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'
import { requireAdmin } from '../middleware/auth'
import { rateLimit } from '../middleware/rateLimit'
import type { LinkCache } from '../services/cache'
import { normalizeCode } from '../services/codes'

function requireDb(db: Client | null): Client {
  if (!db) {
    throw new ApiError(503, 'DATABASE_NOT_CONFIGURED', 'Database is not configured')
  }
  return db
}

function queryNumber(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    return fallback
  }
  return Math.min(max, Math.max(min, Math.trunc(parsed)))
}

function toAdminLink(link: AdminLink, publicBaseUrl: string): AdminLink {
  return {
    ...link,
    shortUrl: `${publicBaseUrl}/s/${link.code}`,
  }
}

export function adminRoute(
  db: Client | null,
  config: AppConfig,
  cache: LinkCache,
  kv?: KVNamespace,
) {
  const route = new Hono()

  route.use('/login', rateLimit(config, kv))
  route.use('*', requireAdmin(config))

  route.post('/login', (context) =>
    context.json({
      ok: true,
      authRequired: config.authRequired,
    }),
  )

  route.post('/migrate', async (context) => {
    const client = requireDb(db)
    const applied = await runWorkerMigrations(client)
    return context.json({ ok: true, applied })
  })

  route.get('/links', async (context) => {
    const client = requireDb(db)
    const limit = queryNumber(context.req.query('limit'), 50, 1, 100)
    const offset = queryNumber(context.req.query('offset'), 0, 0, 1_000_000)
    const query = (context.req.query('q') ?? '').slice(0, 100)
    const result = await listAdminLinks(client, { limit, offset, query })

    return context.json({
      links: result.links.map((link) => toAdminLink(link, config.publicBaseUrl)),
      total: result.total,
      limit,
      offset,
    })
  })

  route.delete('/links/:code', async (context) => {
    const client = requireDb(db)
    const code = normalizeCode(context.req.param('code'))
    if (!code) {
      throw new ApiError(400, 'INVALID_CODE', 'Invalid short code')
    }

    const record = await findLinkByCode(client, code)
    if (!record) {
      throw new ApiError(404, 'NOT_FOUND', 'This CapsuLink does not exist')
    }

    await deleteAccessesByLinkId(client, record.id)
    await deleteLinkById(client, record.id)
    await cache.delete(code)

    return context.json({ ok: true })
  })

  route.get('/analytics', async (context) => {
    const client = requireDb(db)
    const days = queryNumber(context.req.query('days'), 30, 1, 365)
    const rawCode = context.req.query('code')
    const code = rawCode ? (normalizeCode(rawCode) ?? null) : null
    if (rawCode && !code) {
      throw new ApiError(400, 'INVALID_CODE', 'Invalid short code')
    }

    const now = new Date()
    const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    const from = new Date(todayStart - (days - 1) * 86_400_000).toISOString()
    const to = now.toISOString()
    const today = new Date(todayStart).toISOString()
    const range = { from, to, code }

    const [
      summary,
      dayRows,
      countryRows,
      regionRows,
      cityRows,
      referrerRows,
      browserRows,
      osRows,
      deviceRows,
      hourRows,
      linkRows,
      recent,
    ] = await Promise.all([
      getAnalyticsSummary(client, { ...range, today }),
      getByDay(client, range),
      getByCountry(client, range),
      getByRegion(client, range),
      getByCity(client, range),
      getByReferrer(client, range),
      getByBrowser(client, range),
      getByOs(client, range),
      getByDevice(client, range),
      getByHour(client, range),
      getByLink(client, range),
      listRecentAccesses(client, { ...range, limit: 50 }),
    ])

    const dayMap = new Map(dayRows.map((row) => [row.date, row.visits]))
    const byDay = Array.from({ length: days }, (_, index) => {
      const date = new Date(todayStart - (days - 1 - index) * 86_400_000).toISOString().slice(0, 10)
      return { date, visits: dayMap.get(date) ?? 0 }
    })

    const hourMap = new Map(hourRows.map((row) => [row.hour, row.visits]))
    const byHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      visits: hourMap.get(hour) ?? 0,
    }))

    const response: AnalyticsResponse = {
      range: { days, from, to },
      summary,
      byDay,
      byCountry: countryRows,
      byRegion: regionRows,
      byCity: cityRows,
      byReferrer: referrerRows,
      byBrowser: browserRows,
      byOs: osRows,
      byDevice: deviceRows,
      byHour,
      byLink: linkRows.map((row) => ({
        code: row.code,
        title: row.title || row.code,
        visits: row.visits,
      })),
      recent,
    }

    return context.json(response)
  })

  return route
}
