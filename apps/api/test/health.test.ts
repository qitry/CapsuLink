import { createClient } from '@libsql/client'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createApp } from '../src/app'
import { runMigrations } from '../src/db/migrate'

describe('GET /api/health', () => {
  let db: ReturnType<typeof createClient>

  beforeEach(async () => {
    db = createClient({ url: ':memory:' })
    await runMigrations(db, new URL('../migrations', import.meta.url).pathname)
  })

  afterEach(() => {
    db.close()
  })

  it('returns ok when the database responds', async () => {
    const app = createApp({ db })
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      db: 'ok',
    })
  })

  it('returns a JSON 404 for unknown API routes', async () => {
    const app = createApp({ db })
    const response = await app.request('/api/unknown')

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: 'NOT_FOUND',
      },
    })
  })
})
