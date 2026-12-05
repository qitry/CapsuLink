import { describe, expect, it } from 'vite-plus/test'
import { generateCode, isUniqueConstraintError, normalizeCode } from '../src/services/codes'
import { ApiError } from '../src/lib/errors'

describe('short code utilities', () => {
  it('generates codes with the requested length and alphabet', () => {
    for (const length of [4, 6, 12, 32]) {
      const code = generateCode(length)
      expect(code).toHaveLength(length)
      expect(code).toMatch(/^[A-Za-z0-9]+$/)
    }
  })

  it('clamps generated code lengths to the supported range', () => {
    expect(generateCode(1)).toHaveLength(4)
    expect(generateCode(100)).toHaveLength(32)
  })

  it('normalizes valid codes and rejects invalid ones', () => {
    expect(normalizeCode('  Abc123  ')).toBe('Abc123')
    expect(normalizeCode('')).toBeUndefined()
    expect(normalizeCode(null)).toBeUndefined()

    for (const invalid of ['abc', 'with space', 'abc-123', 'a'.repeat(33)]) {
      expect(() => normalizeCode(invalid)).toThrow(ApiError)
    }
  })

  it('recognizes unique constraint errors', () => {
    expect(isUniqueConstraintError({ code: 'SQLITE_CONSTRAINT_UNIQUE' })).toBe(true)
    expect(isUniqueConstraintError(new Error('UNIQUE constraint failed: links.code'))).toBe(true)
    expect(isUniqueConstraintError(new Error('disk I/O error'))).toBe(false)
  })
})
