import type { MiddlewareHandler } from 'hono'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'

interface MemoryEntry {
  count: number
  resetAt: number
}

const memoryCounters = new Map<string, MemoryEntry>()

function clientIp(context: Parameters<MiddlewareHandler>[0]): string {
  return (
    context.req.header('cf-connecting-ip') ??
    context.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local'
  )
}

function retryAfter(now: number, windowMs: number): number {
  return Math.max(1, Math.ceil((windowMs - (now % windowMs)) / 1000))
}

export function rateLimit(config: AppConfig, kv?: KVNamespace): MiddlewareHandler {
  return async (context, next) => {
    if (!config.rateLimit.enabled) {
      await next()
      return
    }

    const now = Date.now()
    const windowId = Math.floor(now / config.rateLimit.windowMs)
    const key = `v1:rate:${clientIp(context)}:${windowId}`

    if (!kv) {
      const current = memoryCounters.get(key)
      if (current && current.resetAt > now && current.count >= config.rateLimit.max) {
        context.header('Retry-After', String(retryAfter(now, config.rateLimit.windowMs)))
        throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.')
      }

      if (!current || current.resetAt <= now) {
        memoryCounters.set(key, { count: 1, resetAt: now + config.rateLimit.windowMs })
      } else {
        current.count += 1
      }

      if (memoryCounters.size > 10_000) {
        for (const [storedKey, entry] of memoryCounters) {
          if (entry.resetAt <= now) {
            memoryCounters.delete(storedKey)
          }
        }
      }

      await next()
      return
    }

    const current = Number((await kv.get(key)) ?? '0')
    if (Number.isFinite(current) && current >= config.rateLimit.max) {
      context.header('Retry-After', String(retryAfter(now, config.rateLimit.windowMs)))
      throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.')
    }

    await kv.put(key, String(current + 1), {
      expirationTtl: Math.max(1, Math.ceil(config.rateLimit.windowMs / 1000) + 1),
    })
    await next()
  }
}
