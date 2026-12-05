import { ApiError } from '../lib/errors'

export function normalizeUrl(input: string, maxLength: number): string {
  const trimmed = input.trim()

  if (!trimmed) {
    throw new ApiError(400, 'INVALID_URL', '请输入链接')
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, 'INVALID_URL', `链接不能超过 ${maxLength} 个字符`)
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new ApiError(400, 'INVALID_URL', '请输入有效的 http/https 链接')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'INVALID_URL', '只支持 http/https 链接')
  }
  if (url.username || url.password) {
    throw new ApiError(400, 'INVALID_URL', '链接不能包含用户名或密码')
  }
  if (url.href.length > maxLength) {
    throw new ApiError(400, 'INVALID_URL', `链接不能超过 ${maxLength} 个字符`)
  }

  return url.href
}

export function titleFromUrl(url: string): string {
  try {
    return new URL(url).hostname || '外部链接'
  } catch {
    return '外部链接'
  }
}

export function normalizeExpiresAt(
  input: string | null | undefined,
  now = Date.now(),
): string | null {
  if (input === null || input === undefined || input.trim() === '') {
    return null
  }

  const timestamp = Date.parse(input)
  if (!Number.isFinite(timestamp)) {
    throw new ApiError(400, 'INVALID_EXPIRY', '过期时间格式不正确')
  }
  if (timestamp <= now) {
    throw new ApiError(400, 'INVALID_EXPIRY', '过期时间必须晚于当前时间')
  }

  return new Date(timestamp).toISOString()
}

export function isExpired(expiresAt: string | null, now = Date.now()): boolean {
  if (!expiresAt) {
    return false
  }
  const timestamp = Date.parse(expiresAt)
  return Number.isFinite(timestamp) && timestamp <= now
}
