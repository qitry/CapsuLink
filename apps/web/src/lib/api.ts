import {
  AdminDeleteResponseSchema,
  AdminLinksResponseSchema,
  AdminLoginResponseSchema,
  AnalyticsResponseSchema,
  MigrationResponseSchema,
  ApiErrorSchema,
  CreateLinkResponseSchema,
  PublicConfigSchema,
  type AdminDeleteResponse,
  type AdminLinksResponse,
  type AdminLoginResponse,
  type AnalyticsResponse,
  type MigrationResponse,
  type Link,
  type PublicConfig,
} from '@capsulink/shared'
import { getAdminToken } from './auth'

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface CreateUrlLinkOptions {
  url: string
  code?: string
  interstitial: boolean
  expiresAt?: string | null
}

function authHeaders(token?: string): Record<string, string> {
  const value = token ?? getAdminToken()
  return value ? { Authorization: `Bearer ${value}` } : {}
}

async function parseError(response: Response): Promise<ApiClientError> {
  try {
    const body = ApiErrorSchema.parse(await response.json())
    return new ApiClientError(
      response.status,
      body.error.code,
      body.error.message,
      body.error.details,
    )
  } catch {
    return new ApiClientError(response.status, 'REQUEST_FAILED', 'Request failed')
  }
}

async function readJson<T>(
  response: Response,
  schema: { parse: (value: unknown) => T },
): Promise<T> {
  if (!response.ok) {
    throw await parseError(response)
  }

  const body: unknown = await response.json()
  return schema.parse(body)
}

export async function getConfig(): Promise<PublicConfig> {
  const response = await fetch('/api/config', {
    headers: { Accept: 'application/json' },
  })
  return readJson(response, PublicConfigSchema)
}

export async function adminLogin(token: string): Promise<AdminLoginResponse> {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...authHeaders(token),
    },
  })
  return readJson(response, AdminLoginResponseSchema)
}

export async function migrateDatabase(): Promise<MigrationResponse> {
  const response = await fetch('/api/admin/migrate', {
    method: 'POST',
    headers: { Accept: 'application/json', ...authHeaders() },
  })
  return readJson(response, MigrationResponseSchema)
}

export async function createUrlLink(input: CreateUrlLinkOptions): Promise<Link> {
  const response = await fetch('/api/links/url', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(input),
  })

  const body = await readJson(response, CreateLinkResponseSchema)
  return body.link
}

export async function getAdminLinks(input: {
  limit: number
  offset: number
  query?: string
}): Promise<AdminLinksResponse> {
  const params = new URLSearchParams({
    limit: String(input.limit),
    offset: String(input.offset),
  })
  if (input.query) {
    params.set('q', input.query)
  }

  const response = await fetch(`/api/admin/links?${params.toString()}`, {
    headers: { Accept: 'application/json', ...authHeaders() },
  })
  return readJson(response, AdminLinksResponseSchema)
}

export async function deleteAdminLink(code: string): Promise<AdminDeleteResponse> {
  const response = await fetch(`/api/admin/links/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...authHeaders() },
  })
  return readJson(response, AdminDeleteResponseSchema)
}

export async function getAnalytics(input: {
  days: number
  code?: string
}): Promise<AnalyticsResponse> {
  const params = new URLSearchParams({ days: String(input.days) })
  if (input.code) {
    params.set('code', input.code)
  }

  const response = await fetch(`/api/admin/analytics?${params.toString()}`, {
    headers: { Accept: 'application/json', ...authHeaders() },
  })
  return readJson(response, AnalyticsResponseSchema)
}
