import { randomInt } from 'node:crypto'
import type { Client } from '@libsql/client'
import {
  DEFAULT_CODE_LENGTH,
  MAX_CODE_LENGTH,
  MIN_CODE_LENGTH,
  SHORT_CODE_ALPHABET,
  ShortCodeSchema,
} from '@capsulink/shared'
import { codeExists } from '../db/links'
import { ApiError } from '../lib/errors'

export function generateCode(length = DEFAULT_CODE_LENGTH): string {
  const safeLength = Math.min(Math.max(length, MIN_CODE_LENGTH), MAX_CODE_LENGTH)
  let code = ''

  for (let index = 0; index < safeLength; index += 1) {
    const char = SHORT_CODE_ALPHABET[randomInt(0, SHORT_CODE_ALPHABET.length)]
    if (!char) {
      throw new ApiError(500, 'CODE_GENERATION_FAILED', '短码生成失败，请重试')
    }
    code += char
  }

  return code
}

export function normalizeCode(input?: string | null): string | undefined {
  const value = input?.trim()
  if (!value) {
    return undefined
  }

  const parsed = ShortCodeSchema.safeParse(value)
  if (!parsed.success) {
    throw new ApiError(400, 'INVALID_CODE', parsed.error.issues[0]?.message ?? '短码格式不正确')
  }

  return parsed.data
}

export async function generateUniqueCode(
  db: Client,
  length = DEFAULT_CODE_LENGTH,
): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = generateCode(length)
    if (!(await codeExists(db, code))) {
      return code
    }
  }

  throw new ApiError(500, 'CODE_GENERATION_FAILED', '短码生成失败，请重试')
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'SQLITE_CONSTRAINT') {
      return true
    }
  }

  const message = error instanceof Error ? error.message : String(error)
  return /unique constraint failed/i.test(message)
}
