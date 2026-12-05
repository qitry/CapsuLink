import { describe, expect, it } from 'vite-plus/test'
import type { LinkRecord } from '../src/db/links'
import { KvLinkCache, MemoryLinkCache } from '../src/services/cache'

const record: LinkRecord = {
  id: 'id-1',
  code: 'abc123',
  targetUrl: 'https://example.com/',
  title: 'example.com',
  interstitial: false,
  expiresAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  accessCount: 0,
  lastAccessedAt: null,
}

describe('link caches', () => {
  it('stores and deletes links in memory', async () => {
    const cache = new MemoryLinkCache()
    expect(await cache.get('abc123')).toBeNull()

    await cache.put('abc123', record)
    expect(await cache.get('abc123')).toEqual(record)

    await cache.delete('abc123')
    expect(await cache.get('abc123')).toBeNull()
  })

  it('tracks misses in memory', async () => {
    const cache = new MemoryLinkCache()
    expect(await cache.getMiss('nope')).toBe(false)
    await cache.putMiss('nope')
    expect(await cache.getMiss('nope')).toBe(true)

    await cache.put('nope', record)
    expect(await cache.getMiss('nope')).toBe(false)
  })

  it('serializes links through a KV namespace', async () => {
    const store = new Map<string, string>()
    const kv = {
      async get(key: string) {
        return store.get(key) ?? null
      },
      async put(key: string, value: string) {
        store.set(key, value)
      },
      async delete(key: string) {
        store.delete(key)
      },
    } as unknown as KVNamespace

    const cache = new KvLinkCache(kv)
    await cache.put('abc123', record)
    expect(store.get('v1:link:abc123')).toContain('"code":"abc123"')
    expect(await cache.get('abc123')).toEqual(record)

    await cache.putMiss('abc123')
    expect(await cache.getMiss('abc123')).toBe(true)

    await cache.put('abc123', record)
    expect(await cache.getMiss('abc123')).toBe(false)

    await cache.delete('abc123')
    expect(await cache.get('abc123')).toBeNull()
  })

  it('treats malformed cached values as misses', async () => {
    const kv = {
      async get() {
        return 'not json'
      },
      async put() {},
      async delete() {},
    } as unknown as KVNamespace

    const cache = new KvLinkCache(kv)
    expect(await cache.get('abc123')).toBeNull()
  })
})
