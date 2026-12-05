import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import type { Link } from '@capsulink/shared'
import { createApp } from '../src/app'
import { createTestContext, type TestContext } from './helpers'

interface LinkResponse {
  link: Link
}

describe('link creation API', () => {
  let context: TestContext
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    context = await createTestContext()
    app = createApp({ db: context.db, config: context.config })
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('creates a URL link with a custom code', async () => {
    const response = await app.request('/api/links/url', {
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
      kind: 'url',
      targetUrl: 'https://example.com/',
      interstitial: false,
      expiresAt: null,
    })
    expect(body.link.shortUrl).toBe('http://localhost:3001/s/Abc123')
  })

  it('generates a six character code when none is provided', async () => {
    const response = await app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    })

    expect(response.status).toBe(201)
    const body = (await response.json()) as LinkResponse
    expect(body.link.code).toMatch(/^[A-Za-z0-9]{6}$/)
    expect(body.link.interstitial).toBe(true)
  })

  it('rejects a duplicate custom code', async () => {
    const payload = JSON.stringify({ url: 'https://example.com', code: 'dup123' })

    const first = await app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    })
    const second = await app.request('/api/links/url', {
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

  it('rejects non-http URLs', async () => {
    const response = await app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'INVALID_URL' },
    })
  })

  it('rejects an expiry in the past', async () => {
    const response = await app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'INVALID_EXPIRY' },
    })
  })

  it('returns public metadata and config', async () => {
    const createResponse = await app.request('/api/links/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com', code: 'meta123' }),
    })
    expect(createResponse.status).toBe(201)

    const metadataResponse = await app.request('/api/links/meta123')
    expect(metadataResponse.status).toBe(200)
    await expect(metadataResponse.json()).resolves.toMatchObject({
      link: { code: 'meta123', kind: 'url' },
    })

    const configResponse = await app.request('/api/config')
    expect(configResponse.status).toBe(200)
    await expect(configResponse.json()).resolves.toMatchObject({
      publicBaseUrl: 'http://localhost:3001',
      defaultCodeLength: 6,
    })
  })
})
