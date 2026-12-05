import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import type { Link } from '@capsulink/shared'
import { createApp } from '../src/app'
import { createTestContext, tinyPng, type TestContext } from './helpers'

interface LinkResponse {
  link: Link
}

function upload(
  app: ReturnType<typeof createApp>,
  options: {
    query?: string
    fileName?: string
    contentType?: string
    body?: Uint8Array
  } = {},
) {
  return app.request(`/api/links/file${options.query ? `?${options.query}` : ''}`, {
    method: 'POST',
    headers: {
      'Content-Type': options.contentType ?? 'image/png',
      ...(options.fileName === undefined
        ? {}
        : { 'X-File-Name': encodeURIComponent(options.fileName) }),
    },
    body: options.body ?? new Uint8Array(tinyPng),
  })
}

describe('file link API', () => {
  let context: TestContext
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    context = await createTestContext()
    app = createApp({ db: context.db, config: context.config })
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('uploads an image and serves preview, range and download', async () => {
    const response = await upload(app, {
      query: 'code=pixel1&interstitial=1',
      fileName: 'pixel.png',
    })

    expect(response.status).toBe(201)
    const body = (await response.json()) as LinkResponse
    expect(body.link).toMatchObject({
      code: 'pixel1',
      kind: 'file',
      mimeType: 'image/png',
      fileName: 'pixel.png',
      size: tinyPng.length,
    })

    const landing = await app.request('/s/pixel1')
    expect(landing.status).toBe(200)
    const landingHtml = await landing.text()
    expect(landingHtml).toContain('<img')
    expect(landingHtml).toContain('/s/pixel1/download')

    const raw = await app.request('/s/pixel1/raw')
    expect(raw.status).toBe(200)
    expect(raw.headers.get('content-type')).toBe('image/png')
    expect(raw.headers.get('content-disposition')).toContain('inline')
    expect(raw.headers.get('accept-ranges')).toBe('bytes')

    const range = await app.request('/s/pixel1/raw', {
      headers: { Range: 'bytes=0-3' },
    })
    expect(range.status).toBe(206)
    expect(range.headers.get('content-range')).toBe(`bytes 0-3/${tinyPng.length}`)

    const download = await app.request('/s/pixel1/download')
    expect(download.status).toBe(200)
    expect(download.headers.get('content-disposition')).toContain('attachment')
  })

  it('serves HTML directly with an isolated CSP when interstitial is disabled', async () => {
    const html = '<!doctype html><html><body><script>alert(1)</script>hello</body></html>'
    const response = await upload(app, {
      query: 'code=html01&interstitial=0',
      fileName: 'page.html',
      contentType: 'text/html',
      body: new Uint8Array(Buffer.from(html)),
    })

    expect(response.status).toBe(201)
    const body = (await response.json()) as LinkResponse
    expect(body.link.mimeType).toBe('text/html')

    const direct = await app.request('/s/html01')
    expect(direct.status).toBe(200)
    expect(direct.headers.get('content-type')).toContain('text/html')
    const csp = direct.headers.get('content-security-policy') ?? ''
    expect(csp).toContain("default-src 'none'")
    expect(csp).toContain("frame-ancestors 'self'")
    expect(csp).not.toContain('script-src')
    expect(direct.headers.get('x-content-type-options')).toBe('nosniff')
    await expect(direct.text()).resolves.toContain('<script>alert(1)</script>')
  })

  it('wraps HTML in an isolated iframe when interstitial is enabled', async () => {
    const html = '<!doctype html><html><body>hello</body></html>'
    const response = await upload(app, {
      query: 'code=html02&interstitial=1',
      fileName: 'page.html',
      contentType: 'text/html',
      body: new Uint8Array(Buffer.from(html)),
    })
    expect(response.status).toBe(201)

    const landing = await app.request('/s/html02')
    expect(landing.status).toBe(200)
    const landingHtml = await landing.text()
    expect(landingHtml).toContain('<iframe')
    expect(landingHtml).toContain('/s/html02/raw')
    expect(landingHtml).toContain('隔离预览')
  })

  it('adds a sandbox when HTML scripts are enabled', async () => {
    await context.cleanup()
    context = await createTestContext({ htmlScriptsEnabled: true })
    app = createApp({ db: context.db, config: context.config })

    const html = '<!doctype html><html><body><script>window.ready = true</script></body></html>'
    const response = await upload(app, {
      query: 'code=html03&interstitial=1',
      fileName: 'page.html',
      contentType: 'text/html',
      body: new Uint8Array(Buffer.from(html)),
    })
    expect(response.status).toBe(201)

    const landing = await app.request('/s/html03')
    const landingHtml = await landing.text()
    expect(landingHtml).toContain('sandbox="allow-scripts"')

    const raw = await app.request('/s/html03/raw')
    expect(raw.headers.get('content-security-policy')).toContain('sandbox allow-scripts')
  })

  it('rejects files larger than the configured limit', async () => {
    await context.cleanup()
    context = await createTestContext({ maxUploadBytes: 16 })
    app = createApp({ db: context.db, config: context.config })

    const response = await upload(app, {
      query: 'code=big001',
      fileName: 'big.bin',
      contentType: 'application/octet-stream',
      body: new Uint8Array(64),
    })

    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'FILE_TOO_LARGE' },
    })
  })

  it('requires a file name', async () => {
    const response = await upload(app, { query: 'code=noname' })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'MISSING_FILE_NAME' },
    })
  })
})
