import { describe, expect, it } from 'vite-plus/test'
import { ApiError } from '../src/lib/errors'
import { generateCode, isUniqueConstraintError, normalizeCode } from '../src/services/codes'

describe('short codes', () => {
  it('generates the requested length using the allowed alphabet', () => {
    const code = generateCode(6)
    expect(code).toMatch(/^[A-Za-z0-9]{6}$/)
  })

  it('clamps the length to the supported range', () => {
    expect(generateCode(1)).toHaveLength(4)
    expect(generateCode(99)).toHaveLength(32)
  })

  it('accepts a valid custom code', () => {
    expect(normalizeCode('abc123')).toBe('abc123')
  })

  it('rejects invalid custom codes', () => {
    expect(() => normalizeCode('abc')).toThrow(ApiError)
    expect(() => normalizeCode('abc-123')).toThrow(ApiError)
  })

  it('treats an empty custom code as absent', () => {
    expect(normalizeCode('')).toBeUndefined()
    expect(normalizeCode(undefined)).toBeUndefined()
  })

  it('detects SQLite unique constraint errors', () => {
    expect(isUniqueConstraintError(new Error('UNIQUE constraint failed: links.code'))).toBe(true)
    expect(isUniqueConstraintError(new Error('other error'))).toBe(false)
  })
})
