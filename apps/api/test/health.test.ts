import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createApp } from '../src/app'
import { createTestContext, type TestContext } from './helpers'

describe('GET /api/health', () => {
  let context: TestContext

  beforeEach(async () => {
    context = await createTestContext()
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('returns ok when the database responds', async () => {
    const app = createApp({ db: context.db, config: context.config })
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      db: 'ok',
    })
  })

  it('returns a JSON 404 for unknown API routes', async () => {
    const app = createApp({ db: context.db, config: context.config })
    const response = await app.request('/api/unknown')

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: 'NOT_FOUND',
      },
    })
  })
})
