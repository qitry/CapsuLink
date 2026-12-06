import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { runKeepAlive } from '../src/services/keepalive'
import { createTestContext, type TestContext } from './helpers'

describe('weekly Turso keepalive', () => {
  let context: TestContext

  beforeEach(async () => {
    context = await createTestContext()
  })

  afterEach(async () => {
    await context.cleanup()
  })

  it('performs one read and one write on app_meta', async () => {
    const first = await runKeepAlive(context.db)
    expect(first.previous).toBeNull()
    expect(Date.parse(first.current)).toBeGreaterThan(0)

    const stored = await context.db.execute({
      sql: "SELECT value FROM app_meta WHERE key = 'last_keepalive_at'",
      args: [],
    })
    expect(stored.rows[0]?.value).toBe(first.current)

    await new Promise((resolve) => setTimeout(resolve, 5))
    const second = await runKeepAlive(context.db)
    expect(second.previous).toBe(first.current)
    expect(Date.parse(second.current)).toBeGreaterThanOrEqual(Date.parse(first.current))
  })
})
