import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import type { Link } from '@capsulink/shared'
import { createApp } from '../src/app'
import { createTestContext, type TestContext } from './helpers'

interface LinkResponse {
  link: Link
}

async function createUrl(
  app: ReturnType<typeof createApp>,
  input: Record<string, unknown>,
): Promise<Link> {
  const response = await app.request('/api/links/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  expect(response.status).toBe(201)
  const body = (await response.json()) as LinkResponse
  return body.link
}

describe('short link serving', () => {
  let context: TestContext
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    context = await createTestContext()
    app = createApp({ db: context.db, config: context.config })
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('redirects directly when the interstitial is disabled', async () => {
    await createUrl(app, {
      url: 'https://example.com',
      code: 'direct',
      interstitial: false,
    })

    const response = await app.request('/s/direct', { redirect: 'manual' })
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://example.com/')
  })

  it('renders an interstitial page when enabled', async () => {
    await createUrl(app, {
      url: 'https://example.com/path?q=1',
      code: 'inter1',
      interstitial: true,
    })

    const response = await app.request('/s/inter1')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
    const body = await response.text()
    expect(body).toContain('即将离开 CapsuLink')
    expect(body).toContain('https://example.com/path?q=1')
    expect(body).toContain('/s/inter1/go')
  })

  it('escapes the target URL in the interstitial page', async () => {
    await createUrl(app, {
      url: 'https://example.com/?q=%3Cscript%3Ealert(1)%3C/script%3E',
      code: 'xss123',
      interstitial: true,
    })

    const response = await app.request('/s/xss123')
    const body = await response.text()
    expect(body).not.toContain('<script>alert(1)</script>')
    expect(body).toContain('%3Cscript%3Ealert(1)%3C/script%3E')
  })

  it('redirects through /go', async () => {
    await createUrl(app, {
      url: 'https://example.com',
      code: 'go1234',
      interstitial: true,
    })

    const response = await app.request('/s/go1234/go', { redirect: 'manual' })
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('https://example.com/')
  })

  it('returns 404 for unknown codes', async () => {
    const response = await app.request('/s/missing')
    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('text/html')
    await expect(response.text()).resolves.toContain('这个 CapsuLink 不存在')
  })

  it('returns 410 for expired links', async () => {
    await createUrl(app, {
      url: 'https://example.com',
      code: 'expire',
      interstitial: false,
    })

    await context.db.execute({
      sql: 'UPDATE links SET expires_at = ? WHERE code = ?',
      args: ['2020-01-01T00:00:00.000Z', 'expire'],
    })

    const response = await app.request('/s/expire')
    expect(response.status).toBe(410)
    await expect(response.text()).resolves.toContain('这个 CapsuLink 已过期')
  })
})
