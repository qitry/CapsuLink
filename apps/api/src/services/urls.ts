import { ApiError } from '../lib/errors'

export function normalizeUrl(input: string, maxLength: number): string {
  const trimmed = input.trim()

  if (!trimmed) {
    throw new ApiError(400, 'INVALID_URL', 'Enter a link')
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, 'INVALID_URL', `Link must be at most ${maxLength} characters`)
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new ApiError(400, 'INVALID_URL', 'Enter a valid http/https link')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'INVALID_URL', 'Only http/https links are supported')
  }
  if (url.username || url.password) {
    throw new ApiError(400, 'INVALID_URL', 'Links with credentials are not supported')
  }
  if (url.href.length > maxLength) {
    throw new ApiError(400, 'INVALID_URL', `Link must be at most ${maxLength} characters`)
  }

  return url.href
}

export function titleFromUrl(url: string): string {
  try {
    return new URL(url).hostname || 'External link'
  } catch {
    return 'External link'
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
    throw new ApiError(400, 'INVALID_EXPIRY', 'Invalid expiry date')
  }
  if (timestamp <= now) {
    throw new ApiError(400, 'INVALID_EXPIRY', 'Expiry must be in the future')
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
