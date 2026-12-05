import type { MiddlewareHandler } from 'hono'
import type { AppConfig } from '../env'
import { ApiError } from '../lib/errors'

async function digest(value: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(value)
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data))
}

export async function tokensMatch(left: string, right: string): Promise<boolean> {
  const [leftDigest, rightDigest] = await Promise.all([digest(left), digest(right)])
  let difference = 0
  for (let index = 0; index < leftDigest.length; index += 1) {
    difference |= (leftDigest[index] ?? 0) ^ (rightDigest[index] ?? 0)
  }
  return difference === 0
}

function requestToken(context: Parameters<MiddlewareHandler>[0]): string {
  const authorization = context.req.header('authorization') ?? ''
  if (authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim()
  }
  return (context.req.header('x-admin-token') ?? '').trim()
}

export function requireAdmin(config: AppConfig): MiddlewareHandler {
  return async (context, next) => {
    if (!config.adminToken) {
      await next()
      return
    }

    const token = requestToken(context)
    if (!token || !(await tokensMatch(token, config.adminToken))) {
      throw new ApiError(401, 'UNAUTHORIZED', 'A valid access token is required')
    }

    await next()
  }
}
