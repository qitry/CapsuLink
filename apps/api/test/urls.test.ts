import { describe, expect, it } from 'vite-plus/test'
import { ApiError } from '../src/lib/errors'
import { isExpired, normalizeExpiresAt, normalizeUrl, titleFromUrl } from '../src/services/urls'

describe('URL utilities', () => {
  it('normalizes http and https links', () => {
    expect(normalizeUrl(' https://example.com ', 2048)).toBe('https://example.com/')
    expect(normalizeUrl('http://example.com/path?q=1', 2048)).toBe('http://example.com/path?q=1')
  })

  it('rejects unsupported or unsafe links', () => {
    for (const input of [
      'javascript:alert(1)',
      'ftp://example.com',
      'https://user:pass@example.com',
      'not a url',
      '',
    ]) {
      expect(() => normalizeUrl(input, 2048)).toThrow(ApiError)
    }
  })

  it('enforces the configured maximum URL length', () => {
    expect(() => normalizeUrl('https://example.com/' + 'a'.repeat(50), 30)).toThrow(ApiError)
  })

  it('derives a title from the hostname', () => {
    expect(titleFromUrl('https://example.com/a')).toBe('example.com')
    expect(titleFromUrl('not a url')).toBe('External link')
  })

  it('normalizes expiry values', () => {
    expect(normalizeExpiresAt(null)).toBeNull()
    expect(normalizeExpiresAt('')).toBeNull()
    expect(normalizeExpiresAt('2030-01-01T00:00:00.000Z')).toBe('2030-01-01T00:00:00.000Z')
    expect(() => normalizeExpiresAt('not a date')).toThrow(ApiError)
    expect(() => normalizeExpiresAt('2020-01-01T00:00:00.000Z')).toThrow(ApiError)
  })

  it('detects expired timestamps', () => {
    expect(isExpired(null)).toBe(false)
    expect(isExpired('2020-01-01T00:00:00.000Z')).toBe(true)
    expect(isExpired('2999-01-01T00:00:00.000Z')).toBe(false)
    expect(isExpired('not a date')).toBe(false)
  })
})
