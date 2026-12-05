import { describe, expect, it } from 'vite-plus/test'
import { formatExpiry } from './format'

describe('date helpers', () => {
  it('labels never-expiring links', () => {
    expect(formatExpiry(null)).toBe('永不过期')
    expect(formatExpiry(null, 'en')).toBe('Never')
  })

  it('formats valid ISO timestamps', () => {
    expect(formatExpiry('2030-01-01T00:00:00.000Z')).not.toBe('2030-01-01T00:00:00.000Z')
  })

  it('returns invalid input unchanged', () => {
    expect(formatExpiry('not a date')).toBe('not a date')
  })
})
