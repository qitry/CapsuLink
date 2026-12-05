import { describe, expect, it } from 'vite-plus/test'
import { formatBytes, formatExpiry, previewKindFromMime } from './files'

describe('file helpers', () => {
  it('formats byte sizes', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(100 * 1024 * 1024)).toBe('100 MB')
  })

  it('classifies previewable MIME types', () => {
    expect(previewKindFromMime('text/html')).toBe('html')
    expect(previewKindFromMime('image/svg+xml')).toBe('svg')
    expect(previewKindFromMime('image/png')).toBe('image')
    expect(previewKindFromMime('video/mp4')).toBe('video')
    expect(previewKindFromMime('audio/mpeg')).toBe('audio')
    expect(previewKindFromMime(null)).toBe('other')
  })

  it('labels never-expiring links', () => {
    expect(formatExpiry(null)).toBe('永不过期')
  })
})
