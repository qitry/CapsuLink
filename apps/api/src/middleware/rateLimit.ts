import { getConnInfo } from '@hono/node-server/conninfo'
import type { Context, MiddlewareHandler } from 'hono'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

function resolveClientIp(context: Context, config: AppConfig): string {
  if (config.trustProxy) {
    const forwarded = context.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    if (forwarded) {
      return forwarded
    }
  }

  try {
    return getConnInfo(context).remote.address ?? 'unknown'
  } catch {
    return 'unknown'
  }
}

export function rateLimit(config: AppConfig): MiddlewareHandler {
  return async (context, next) => {
    if (!config.rateLimit.enabled) {
      await next()
      return
    }

    const ip = resolveClientIp(context, config)
    const now = Date.now()
    let bucket = buckets.get(ip)

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + config.rateLimit.windowMs,
      }
      buckets.set(ip, bucket)
    }

    bucket.count += 1

    if (bucket.count > config.rateLimit.max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      context.header('Retry-After', String(retryAfter))
      throw new ApiError(429, 'RATE_LIMITED', '请求过于频繁，请稍后再试')
    }

    if (buckets.size > 10_000) {
      for (const [key, value] of buckets) {
        if (value.resetAt <= now) {
          buckets.delete(key)
        }
      }
    }

    await next()
  }
}
