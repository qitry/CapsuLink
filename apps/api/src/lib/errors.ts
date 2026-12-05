export type ApiStatus = 400 | 401 | 403 | 404 | 409 | 410 | 413 | 429 | 500 | 502 | 503

export class ApiError extends Error {
  readonly status: ApiStatus
  readonly code: string
  readonly details?: unknown

  constructor(status: ApiStatus, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}
