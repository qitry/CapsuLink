import { createApp } from './app'
import { getDb } from './db/client'
import { readConfig, type Bindings } from './env'
import { KvLinkCache, MemoryLinkCache } from './services/cache'
import { runKeepAlive } from './services/keepalive'

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    const config = readConfig(env, new URL(request.url).origin)
    const db = getDb(config)
    const kv = env.SHORTURL_CACHE ?? env.CACHE
    const cache = kv ? new KvLinkCache(kv) : new MemoryLinkCache()
    const app = createApp({ db, config, cache, ...(kv ? { kv } : {}) })

    const url = new URL(request.url)
    const isAppRoute = url.pathname.startsWith('/api/') || url.pathname.startsWith('/s/')

    if (!isAppRoute && env.ASSETS) {
      const asset = await env.ASSETS.fetch(request)
      if (asset.status !== 404) {
        return asset
      }
      if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) {
        return env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request))
      }
      return asset
    }

    return app.fetch(request, env, ctx)
  },

  async scheduled(
    _controller: ScheduledController,
    env: Bindings,
    _ctx: ExecutionContext,
  ): Promise<void> {
    const config = readConfig(env)
    if (!config.databaseConfigured) {
      console.warn('Weekly keepalive skipped: LIBSQL_URL is not configured')
      return
    }

    const db = getDb(config)
    if (!db) {
      return
    }

    try {
      const result = await runKeepAlive(db)
      console.warn(
        `Weekly Turso keepalive completed: ${result.previous ?? 'none'} -> ${result.current}`,
      )
    } catch (error) {
      console.error('Weekly Turso keepalive failed', error)
    }
  },
}
