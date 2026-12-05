export type ApiStatus = 400 | 401 | 403 | 404 | 409 | 410 | 413 | 415 | 429 | 500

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

export class FileTooLargeError extends ApiError {
  constructor(limitBytes: number) {
    super(413, 'FILE_TOO_LARGE', `文件不能超过 ${formatMegabytes(limitBytes)}`)
    this.name = 'FileTooLargeError'
  }
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024)
  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`
}
