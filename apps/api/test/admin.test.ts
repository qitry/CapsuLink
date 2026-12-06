import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { insertAccess } from '../src/db/analytics'
import { findLinkByCode } from '../src/db/links'
import { recordVisit } from '../src/services/analytics'
import { createTestContext, type TestContext } from './helpers'

const auth = { Authorization: 'Bearer secret' }

async function createLink(context: TestContext, code = 'stats1') {
  const response = await context.app.request('/api/links/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ url: 'https://example.com/stats', code }),
  })
  expect(response.status).toBe(201)
  return (await response.json()) as { link: { code: string } }
}

async function addAccess(context: TestContext, code: string, index: number) {
  const record = await findLinkByCode(context.db, code)
  if (!record) {
    throw new Error('link missing')
  }
  await insertAccess(context.db, {
    id: crypto.randomUUID(),
    linkId: record.id,
    code,
    accessedAt: new Date().toISOString(),
    path: `/s/${code}`,
    country: 'CN',
    region: 'Beijing',
    city: 'Beijing',
    colo: 'HKG',
    timezone: 'Asia/Shanghai',
    continent: 'AS',
    latitude: 39.9,
    longitude: 116.4,
    asn: 4134,
    asOrganization: 'Example ISP',
    referrer: 'https://google.com/search',
    referrerHost: 'google.com',
    browser: 'Chrome',
    browserVersion: '120.0',
    os: 'macOS',
    osVersion: '14.0',
    deviceType: 'desktop',
    userAgent: 'test-agent',
    visitorHash: `visitor-${index}`,
  })
}

describe('admin auth and management', () => {
  let context: TestContext

  beforeEach(async () => {
    context = await createTestContext({ adminToken: 'secret', authRequired: true })
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('requires the configured token for creation and admin routes', async () => {
    const missing = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    })
    expect(missing.status).toBe(401)

    const wrong = await context.app.request('/api/admin/login', {
      method: 'POST',
      headers: { Authorization: 'Bearer wrong' },
    })
    expect(wrong.status).toBe(401)

    const login = await context.app.request('/api/admin/login', {
      method: 'POST',
      headers: auth,
    })
    expect(login.status).toBe(200)
    await expect(login.json()).resolves.toEqual({ ok: true, authRequired: true })

    const config = await context.app.request('/api/config')
    await expect(config.json()).resolves.toMatchObject({ authRequired: true })
  })

  it('lists and deletes links with analytics cascade', async () => {
    await createLink(context)
    await addAccess(context, 'stats1', 1)
    await addAccess(context, 'stats1', 2)

    const list = await context.app.request('/api/admin/links', { headers: auth })
    expect(list.status).toBe(200)
    const listBody = (await list.json()) as {
      links: Array<{ code: string; accessCount: number; shortUrl: string }>
      total: number
    }
    expect(listBody.total).toBe(1)
    expect(listBody.links[0]).toMatchObject({
      code: 'stats1',
      accessCount: 2,
      shortUrl: 'http://localhost:5173/s/stats1',
    })

    const analytics = await context.app.request('/api/admin/analytics?days=7', {
      headers: auth,
    })
    expect(analytics.status).toBe(200)
    const body = (await analytics.json()) as {
      summary: {
        totalLinks: number
        visitsInRange: number
        uniqueVisitors: number
      }
      byDay: Array<{ date: string; visits: number }>
      byCountry: Array<{ country: string; visits: number }>
      byRegion: Array<{ region: string; visits: number }>
      byCity: Array<{ city: string; visits: number }>
      byReferrer: Array<{ referrer: string; visits: number }>
      byBrowser: Array<{ browser: string; visits: number }>
      byOs: Array<{ os: string; visits: number }>
      byDevice: Array<{ device: string; visits: number }>
      byHour: Array<{ hour: number; visits: number }>
      byLink: Array<{ code: string; visits: number }>
      recent: unknown[]
    }
    expect(body.summary).toMatchObject({
      totalLinks: 1,
      visitsInRange: 2,
      uniqueVisitors: 2,
    })
    expect(body.byDay).toHaveLength(7)
    expect(body.byHour).toHaveLength(24)
    expect(body.byCountry).toContainEqual({ country: 'CN', visits: 2 })
    expect(body.byRegion).toContainEqual({ region: 'Beijing', country: 'CN', visits: 2 })
    expect(body.byCity).toContainEqual({
      city: 'Beijing',
      region: 'Beijing',
      country: 'CN',
      visits: 2,
    })
    expect(body.byReferrer).toContainEqual({ referrer: 'google.com', visits: 2 })
    expect(body.byBrowser).toContainEqual({ browser: 'Chrome', visits: 2 })
    expect(body.byOs).toContainEqual({ os: 'macOS', visits: 2 })
    expect(body.byDevice).toContainEqual({ device: 'desktop', visits: 2 })
    expect(body.byLink).toContainEqual({ code: 'stats1', title: 'example.com', visits: 2 })
    expect(body.recent).toHaveLength(2)

    const deleted = await context.app.request('/api/admin/links/stats1', {
      method: 'DELETE',
      headers: auth,
    })
    expect(deleted.status).toBe(200)

    const after = await context.app.request('/api/admin/links', { headers: auth })
    await expect(after.json()).resolves.toMatchObject({ total: 0 })

    const rows = await context.db.execute('SELECT COUNT(*) AS total FROM accesses')
    expect(Number(rows.rows[0]?.total)).toBe(0)
  })

  it('records a visit when a short link is opened', async () => {
    await createLink(context, 'visit1')

    const response = await context.app.request('/s/visit1', {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        referer: 'https://news.example.com/post',
        'cf-connecting-ip': '203.0.113.9',
      },
    })
    expect(response.status).toBe(302)

    await new Promise((resolve) => setTimeout(resolve, 50))

    const rows = await context.db.execute(
      'SELECT country, referrer_host, browser, os, device_type, path FROM accesses',
    )
    expect(rows.rows).toHaveLength(1)
    expect(rows.rows[0]).toMatchObject({
      country: null,
      referrer_host: 'news.example.com',
      browser: 'Chrome',
      os: 'macOS',
      device_type: 'desktop',
      path: '/s/visit1',
    })

    const link = await findLinkByCode(context.db, 'visit1')
    expect(link?.accessCount).toBe(1)
  })

  it('records Cloudflare geo metadata and falls back to CF-IPCountry', async () => {
    await createLink(context, 'geo1')
    const first = await findLinkByCode(context.db, 'geo1')
    expect(first).not.toBeNull()

    const request = new Request('http://localhost/s/geo1', {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'cf-connecting-ip': '198.51.100.20',
      },
    })
    Object.defineProperty(request, 'cf', {
      value: {
        country: 'JP',
        region: 'Tokyo',
        city: 'Tokyo',
        continent: 'AS',
        timezone: 'Asia/Tokyo',
        colo: 'NRT',
        latitude: '35.6',
        longitude: '139.6',
        asn: 2516,
        asOrganization: 'KDDI',
      },
    })
    await recordVisit(context.db, first!, request)

    const firstRow = await context.db.execute(
      'SELECT country, region, city, browser, os, device_type FROM accesses WHERE code = ?',
      ['geo1'],
    )
    expect(firstRow.rows[0]).toMatchObject({
      country: 'JP',
      region: 'Tokyo',
      city: 'Tokyo',
      browser: 'Chrome',
      os: 'macOS',
      device_type: 'desktop',
    })

    await createLink(context, 'geo2')
    const second = await findLinkByCode(context.db, 'geo2')
    expect(second).not.toBeNull()
    const headerOnly = new Request('http://localhost/s/geo2', {
      headers: { 'cf-ipcountry': 'DE', 'user-agent': 'curl/8.0' },
    })
    await recordVisit(context.db, second!, headerOnly)

    const secondRow = await context.db.execute(
      'SELECT country, region, city FROM accesses WHERE code = ?',
      ['geo2'],
    )
    expect(secondRow.rows[0]).toMatchObject({ country: 'DE', region: null, city: null })
  })

  it('keeps request.cf through the Hono route', async () => {
    await createLink(context, 'cfroute')
    const request = new Request('http://localhost/s/cfroute', {
      headers: {
        'user-agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0',
        'cf-connecting-ip': '198.51.100.21',
      },
    })
    Object.defineProperty(request, 'cf', {
      value: {
        country: 'JP',
        region: 'Tokyo',
        city: 'Tokyo',
        continent: 'AS',
        timezone: 'Asia/Tokyo',
        colo: 'NRT',
        latitude: '35.6',
        longitude: '139.6',
        asn: 2516,
        asOrganization: 'KDDI',
      },
    })

    const response = await context.app.fetch(
      request,
      {} as never,
      {
        waitUntil(promise: Promise<unknown>) {
          void promise
        },
        passThroughOnException() {},
      } as ExecutionContext,
    )
    expect(response.status).toBe(302)

    await new Promise((resolve) => setTimeout(resolve, 50))
    const rows = await context.db.execute(
      'SELECT country, region, city, browser FROM accesses WHERE code = ?',
      ['cfroute'],
    )
    expect(rows.rows[0]).toMatchObject({
      country: 'JP',
      region: 'Tokyo',
      city: 'Tokyo',
      browser: 'Firefox',
    })
  })

  it('reports an unmigrated database and migrates it from the admin API', async () => {
    await context.cleanup()
    context = await createTestContext(
      { adminToken: 'secret', authRequired: true },
      { migrate: false },
    )

    const before = await context.app.request('/api/config')
    await expect(before.json()).resolves.toMatchObject({
      databaseConfigured: true,
      databaseMigrated: false,
      authRequired: true,
    })

    const migrated = await context.app.request('/api/admin/migrate', {
      method: 'POST',
      headers: auth,
    })
    expect(migrated.status).toBe(200)
    const migrationBody = (await migrated.json()) as { ok: boolean; applied: string[] }
    expect(migrationBody.ok).toBe(true)
    expect(migrationBody.applied).toHaveLength(3)

    const after = await context.app.request('/api/config')
    await expect(after.json()).resolves.toMatchObject({
      databaseConfigured: true,
      databaseMigrated: true,
    })

    const created = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ url: 'https://example.com/migrated' }),
    })
    expect(created.status).toBe(201)
  })

  it('leaves the admin open when no token is configured', async () => {
    await context.cleanup()
    context = await createTestContext()

    const login = await context.app.request('/api/admin/login', { method: 'POST' })
    expect(login.status).toBe(200)
    await expect(login.json()).resolves.toEqual({ ok: true, authRequired: false })

    const created = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/open' }),
    })
    expect(created.status).toBe(201)
  })
})
