import { describe, expect, it } from 'vite-plus/test'
import { ApiError } from '../src/lib/errors'
import { isExpired, normalizeExpiresAt, normalizeUrl, titleFromUrl } from '../src/services/urls'

describe('URL validation', () => {
  it('normalizes http and https URLs', () => {
    expect(normalizeUrl('https://example.com', 2048)).toBe('https://example.com/')
    expect(normalizeUrl('http://example.com/a', 2048)).toBe('http://example.com/a')
  })

  it('rejects non-http protocols', () => {
    expect(() => normalizeUrl('javascript:alert(1)', 2048)).toThrow(ApiError)
    expect(() => normalizeUrl('ftp://example.com', 2048)).toThrow(ApiError)
  })

  it('rejects URLs with credentials', () => {
    expect(() => normalizeUrl('https://user:pass@example.com', 2048)).toThrow(ApiError)
  })

  it('extracts a hostname title', () => {
    expect(titleFromUrl('https://example.com/path')).toBe('example.com')
  })
})

describe('expiry validation', () => {
  it('returns null for never', () => {
    expect(normalizeExpiresAt(null)).toBeNull()
    expect(normalizeExpiresAt(undefined)).toBeNull()
  })

  it('normalizes a future date', () => {
    const future = new Date(Date.now() + 60_000).toISOString()
    expect(normalizeExpiresAt(future)).toBe(future)
  })

  it('rejects past and invalid dates', () => {
    expect(() => normalizeExpiresAt('2020-01-01T00:00:00.000Z')).toThrow(ApiError)
    expect(() => normalizeExpiresAt('not-a-date')).toThrow(ApiError)
  })

  it('detects expired timestamps', () => {
    expect(isExpired(null)).toBe(false)
    expect(isExpired('2020-01-01T00:00:00.000Z')).toBe(true)
    expect(isExpired(new Date(Date.now() + 60_000).toISOString())).toBe(false)
  })
})
