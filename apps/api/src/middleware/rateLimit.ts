import type { MiddlewareHandler } from 'hono'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'

function clientIp(context: Parameters<MiddlewareHandler>[0]): string {
  return (
    context.req.header('cf-connecting-ip') ??
    context.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local'
  )
}

export function rateLimit(config: AppConfig, kv: KVNamespace): MiddlewareHandler {
  return async (context, next) => {
    if (!config.rateLimit.enabled) {
      await next()
      return
    }

    const now = Date.now()
    const windowId = Math.floor(now / config.rateLimit.windowMs)
    const key = `v1:rate:${clientIp(context)}:${windowId}`
    const current = Number((await kv.get(key)) ?? '0')

    if (Number.isFinite(current) && current >= config.rateLimit.max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((config.rateLimit.windowMs - (now % config.rateLimit.windowMs)) / 1000),
      )
      context.header('Retry-After', String(retryAfter))
      throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.')
    }

    await kv.put(key, String(current + 1), {
      expirationTtl: Math.max(1, Math.ceil(config.rateLimit.windowMs / 1000) + 1),
    })
    await next()
  }
}
