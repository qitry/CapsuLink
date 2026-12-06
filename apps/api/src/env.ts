export interface Bindings {
  CACHE?: KVNamespace
  SHORTURL_CACHE?: KVNamespace
  ASSETS: Fetcher
  LIBSQL_URL?: string
  LIBSQL_AUTH_TOKEN?: string
  ADMIN_TOKEN?: string
  PUBLIC_BASE_URL?: string
  CORS_ORIGIN?: string
  MAX_URL_LENGTH?: string
  DEFAULT_CODE_LENGTH?: string
  RATE_LIMIT_ENABLED?: string
  RATE_LIMIT_WINDOW_MS?: string
  RATE_LIMIT_MAX?: string
}

export interface AppConfig {
  publicBaseUrl: string
  corsOrigins: string[]
  databaseUrl: string
  databaseAuthToken: string | undefined
  databaseConfigured: boolean
  adminToken: string | undefined
  authRequired: boolean
  maxUrlLength: number
  defaultCodeLength: number
  rateLimit: {
    enabled: boolean
    windowMs: number
    max: number
  }
}

function toBoolean(value: string | undefined, fallback = false): boolean {
  if (value === undefined) {
    return fallback
  }
  return value === '1' || value === 'true'
}

function toNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function normalizeBaseUrl(value: string | undefined, fallback?: string): string {
  return (value?.trim() || fallback || 'http://localhost:5173').replace(/\/+$/, '')
}

export function readConfig(env: Bindings, fallbackBaseUrl?: string): AppConfig {
  const publicBaseUrl = normalizeBaseUrl(env.PUBLIC_BASE_URL, fallbackBaseUrl)
  const databaseUrl = env.LIBSQL_URL?.trim() ?? ''
  const databaseAuthToken = env.LIBSQL_AUTH_TOKEN?.trim() || undefined
  const adminToken = env.ADMIN_TOKEN?.trim() || undefined
  const corsOrigins = (env.CORS_ORIGIN ?? publicBaseUrl)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  return {
    publicBaseUrl,
    corsOrigins,
    databaseUrl,
    databaseAuthToken,
    databaseConfigured: Boolean(databaseUrl),
    adminToken,
    authRequired: Boolean(adminToken),
    maxUrlLength: toNumber(env.MAX_URL_LENGTH, 2048),
    defaultCodeLength: toNumber(env.DEFAULT_CODE_LENGTH, 6),
    rateLimit: {
      enabled: toBoolean(env.RATE_LIMIT_ENABLED, true),
      windowMs: toNumber(env.RATE_LIMIT_WINDOW_MS, 60_000),
      max: toNumber(env.RATE_LIMIT_MAX, 30),
    },
  }
}
