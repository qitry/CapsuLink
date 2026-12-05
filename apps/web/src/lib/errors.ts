import type { MessageKey } from '@capsulink/shared'
import { ApiClientError } from './api'
import type { Translate } from '../composables/useI18n'

const errorKeys: Record<string, MessageKey> = {
  CODE_TAKEN: 'error.codeTaken',
  INVALID_URL: 'error.invalidUrl',
  INVALID_CODE: 'error.invalidCode',
  INVALID_EXPIRY: 'error.invalidExpiry',
  VALIDATION_ERROR: 'error.validation',
  RATE_LIMITED: 'error.rateLimited',
  UNAUTHORIZED: 'error.unauthorized',
  DATABASE_NOT_CONFIGURED: 'error.databaseNotConfigured',
}

export function messageForError(error: unknown, t: Translate): string {
  if (error instanceof ApiClientError) {
    const key = errorKeys[error.code]
    if (key) {
      return t(key)
    }
  }
  return t('error.generic')
}
