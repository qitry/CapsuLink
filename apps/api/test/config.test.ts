import { describe, expect, it } from 'vite-plus/test'
import { readConfig, type Bindings } from '../src/env'

const baseEnv = {
  CACHE: {} as KVNamespace,
  ASSETS: {} as Fetcher,
} satisfies Bindings

describe('environment configuration', () => {
  it('reports an unconfigured database without a URL', () => {
    const config = readConfig(baseEnv)
    expect(config.databaseConfigured).toBe(false)
    expect(config.authRequired).toBe(false)
    expect(config.publicBaseUrl).toBe('http://localhost:5173')
  })

  it('uses the request origin when PUBLIC_BASE_URL is blank', () => {
    const config = readConfig(
      { ...baseEnv, PUBLIC_BASE_URL: '' },
      'https://capsulink.example.workers.dev',
    )
    expect(config.publicBaseUrl).toBe('https://capsulink.example.workers.dev')
  })

  it('parses limits, rate limiting, and CORS origins', () => {
    const config = readConfig({
      ...baseEnv,
      LIBSQL_URL: 'libsql://db.example.com',
      ADMIN_TOKEN: 'secret',
      PUBLIC_BASE_URL: 'https://capsu.example.com/',
      CORS_ORIGIN: 'https://a.example.com, https://b.example.com',
      MAX_URL_LENGTH: '1024',
      DEFAULT_CODE_LENGTH: '8',
      RATE_LIMIT_ENABLED: 'false',
      RATE_LIMIT_WINDOW_MS: '30000',
      RATE_LIMIT_MAX: '10',
    })

    expect(config.databaseConfigured).toBe(true)
    expect(config.authRequired).toBe(true)
    expect(config.publicBaseUrl).toBe('https://capsu.example.com')
    expect(config.corsOrigins).toEqual(['https://a.example.com', 'https://b.example.com'])
    expect(config.maxUrlLength).toBe(1024)
    expect(config.defaultCodeLength).toBe(8)
    expect(config.rateLimit).toEqual({ enabled: false, windowMs: 30000, max: 10 })
  })

  it('falls back to safe defaults for invalid numbers', () => {
    const config = readConfig({
      ...baseEnv,
      MAX_URL_LENGTH: '-1',
      DEFAULT_CODE_LENGTH: '0',
    })
    expect(config.maxUrlLength).toBe(2048)
    expect(config.defaultCodeLength).toBe(6)
  })

  it('defaults rate limiting on', () => {
    const config = readConfig(baseEnv)
    expect(config.rateLimit).toEqual({ enabled: true, windowMs: 60000, max: 30 })
  })
})
