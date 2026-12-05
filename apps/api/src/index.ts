import { createApp } from './app'
import { getDb } from './db/client'
import { readConfig, type Bindings } from './env'
import { KvLinkCache } from './services/cache'

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    const config = readConfig(env, new URL(request.url).origin)
    const db = getDb(config)
    const cache = new KvLinkCache(env.CACHE)
    const app = createApp({ db, config, cache, kv: env.CACHE })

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
}
