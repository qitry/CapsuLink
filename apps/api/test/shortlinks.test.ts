import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import type { Link } from '@capsulink/shared'
import { deleteLinkById, insertLink } from '../src/db/links'
import { createTestContext, type TestContext } from './helpers'

interface LinkResponse {
  link: Link
}

async function createUrl(context: TestContext, body: Record<string, unknown>) {
  return context.app.request('/api/links/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('Worker short links', () => {
  let context: TestContext

  beforeEach(async () => {
    context = await createTestContext()
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('renders the interstitial and redirects through /go', async () => {
    const created = await createUrl(context, {
      url: 'https://example.com/article',
      code: 'inter1',
      interstitial: true,
    })
    expect(created.status).toBe(201)

    const page = await context.app.request('/s/inter1')
    expect(page.status).toBe(200)
    expect(page.headers.get('content-type')).toContain('text/html')
    const html = await page.text()
    expect(html).toContain('https://example.com/article')
    expect(html).toContain('/s/inter1/go')

    const go = await context.app.request('/s/inter1/go')
    expect(go.status).toBe(302)
    expect(go.headers.get('location')).toBe('https://example.com/article')
  })

  it('redirects directly when the interstitial is disabled', async () => {
    const created = await createUrl(context, {
      url: 'https://example.com/direct',
      code: 'direct1',
      interstitial: false,
    })
    expect(created.status).toBe(201)

    const response = await context.app.request('/s/direct1')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://example.com/direct')
  })

  it('defaults new links to a direct redirect', async () => {
    const created = await createUrl(context, {
      url: 'https://example.com/default',
      code: 'default1',
    })
    expect(created.status).toBe(201)

    const response = await context.app.request('/s/default1')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://example.com/default')
  })

  it('returns localized 404 and 410 pages', async () => {
    const missing = await context.app.request('/s/nothing')
    expect(missing.status).toBe(404)
    expect(await missing.text()).toContain('这个 CapsuLink 不存在')

    const english = await context.app.request('/s/nothing?lang=en')
    expect(english.status).toBe(404)
    expect(await english.text()).toContain('This CapsuLink does not exist')

    await insertLink(context.db, {
      id: crypto.randomUUID(),
      code: 'expired1',
      targetUrl: 'https://example.com',
      title: 'example.com',
      interstitial: false,
      expiresAt: '2020-01-01T00:00:00.000Z',
    })

    const expired = await context.app.request('/s/expired1')
    expect(expired.status).toBe(410)
    expect(await expired.text()).toContain('这个 CapsuLink 已过期')
  })

  it('serves metadata from cache after the database row is gone', async () => {
    const created = await createUrl(context, {
      url: 'https://example.com/cached',
      code: 'cache01',
      interstitial: false,
    })
    expect(created.status).toBe(201)
    const body = (await created.json()) as LinkResponse

    const rows = await context.db.execute({
      sql: 'SELECT id FROM links WHERE code = ?',
      args: ['cache01'],
    })
    const id = String(rows.rows[0]?.id)
    await deleteLinkById(context.db, id)

    const cached = await context.app.request('/api/links/cache01')
    expect(cached.status).toBe(200)
    await expect(cached.json()).resolves.toMatchObject({
      link: { code: 'cache01', shortUrl: body.link.shortUrl },
    })

    await context.cache.delete('cache01')
    const missing = await context.app.request('/api/links/cache01')
    expect(missing.status).toBe(404)
  })

  it('caches misses briefly', async () => {
    const first = await context.app.request('/api/links/miss01')
    expect(first.status).toBe(404)

    await insertLink(context.db, {
      id: crypto.randomUUID(),
      code: 'miss01',
      targetUrl: 'https://example.com',
      title: 'example.com',
      interstitial: false,
      expiresAt: null,
    })

    const second = await context.app.request('/api/links/miss01')
    expect(second.status).toBe(404)
  })
})
