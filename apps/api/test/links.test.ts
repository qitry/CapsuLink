import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import type { Link } from '@capsulink/shared'
import { createTestContext, type TestContext } from './helpers'

interface LinkResponse {
  link: Link
}

describe('Worker link API', () => {
  let context: TestContext

  beforeEach(async () => {
    context = await createTestContext()
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('creates a URL link with a custom code', async () => {
    const response = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com',
        code: 'Abc123',
        interstitial: false,
      }),
    })

    expect(response.status).toBe(201)
    const body = (await response.json()) as LinkResponse
    expect(body.link).toMatchObject({
      code: 'Abc123',
      title: 'example.com',
      targetUrl: 'https://example.com/',
      interstitial: false,
      expiresAt: null,
    })
    expect(body.link.shortUrl).toBe('http://localhost:5173/s/Abc123')
  })

  it('generates a six character code and defaults the interstitial off', async () => {
    const response = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    })

    expect(response.status).toBe(201)
    const body = (await response.json()) as LinkResponse
    expect(body.link.code).toMatch(/^[A-Za-z0-9]{6}$/)
    expect(body.link.interstitial).toBe(false)
  })

  it('rejects duplicate codes', async () => {
    const payload = JSON.stringify({ url: 'https://example.com', code: 'dup123' })
    const first = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    })
    const second = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    })

    expect(first.status).toBe(201)
    expect(second.status).toBe(409)
    await expect(second.json()).resolves.toMatchObject({
      error: { code: 'CODE_TAKEN' },
    })
  })

  it('rejects invalid URLs and past expiries', async () => {
    const invalidUrl = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    })
    expect(invalidUrl.status).toBe(400)

    const invalidExpiry = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    })
    expect(invalidExpiry.status).toBe(400)
  })

  it('returns metadata and config', async () => {
    await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com', code: 'meta123' }),
    })

    const metadata = await context.app.request('/api/links/meta123')
    expect(metadata.status).toBe(200)
    await expect(metadata.json()).resolves.toMatchObject({
      link: { code: 'meta123', targetUrl: 'https://example.com/' },
    })

    const config = await context.app.request('/api/config')
    expect(config.status).toBe(200)
    await expect(config.json()).resolves.toMatchObject({
      publicBaseUrl: 'http://localhost:5173',
      databaseConfigured: true,
      databaseMigrated: true,
      authRequired: false,
      maxUrlLength: 2048,
      defaultCodeLength: 6,
    })
  })

  it('works without a KV binding', async () => {
    await context.cleanup()
    context = await createTestContext({}, { kv: false })

    const response = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/no-kv', code: 'nokv01' }),
    })
    expect(response.status).toBe(201)
  })

  it('uses the in-memory rate limiter when KV is missing', async () => {
    await context.cleanup()
    context = await createTestContext(
      { rateLimit: { enabled: true, windowMs: 60_000, max: 1 } },
      { kv: false },
    )

    const first = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/rate-1', code: 'rate01' }),
    })
    const second = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/rate-2', code: 'rate02' }),
    })

    expect(first.status).toBe(201)
    expect(second.status).toBe(429)
    await expect(second.json()).resolves.toMatchObject({
      error: { code: 'RATE_LIMITED' },
    })
  })

  it('returns 503 when the database is not configured', async () => {
    await context.cleanup()
    context = await createTestContext({ databaseConfigured: false })

    const response = await context.app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    })
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'DATABASE_NOT_CONFIGURED' },
    })
  })
})
