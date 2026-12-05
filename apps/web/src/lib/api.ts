import {
  ApiErrorSchema,
  CreateLinkResponseSchema,
  PublicConfigSchema,
  type CreateFileLinkOptions,
  type Link,
  type PublicConfig,
} from '@capsulink/shared'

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
    return new ApiClientError(response.status, 'REQUEST_FAILED', '请求失败，请稍后重试')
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

export async function createUrlLink(input: {
  url: string
  code?: string
  interstitial: boolean
  expiresAt?: string | null
}): Promise<Link> {
  const response = await fetch('/api/links/url', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(input),
  })

  const body = await readJson(response, CreateLinkResponseSchema)
  return body.link
}

export async function createFileLink(file: File, options: CreateFileLinkOptions): Promise<Link> {
  const params = new URLSearchParams()
  if (options.code) {
    params.set('code', options.code)
  }
  params.set('interstitial', options.interstitial ? '1' : '0')
  if (options.expiresAt) {
    params.set('expiresAt', options.expiresAt)
  }

  const response = await fetch(`/api/links/file?${params.toString()}`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      Accept: 'application/json',
    },
    body: file,
  })

  const body = await readJson(response, CreateLinkResponseSchema)
  return body.link
}
