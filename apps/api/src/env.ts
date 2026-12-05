import { join, resolve } from 'node:path'
import { z } from 'zod'

const BooleanStringSchema = z.enum(['0', '1', 'true', 'false'])
const booleanDefault = (value: '0' | '1') =>
  BooleanStringSchema.default(value).transform((input) => input === '1' || input === 'true')

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LIBSQL_URL: z.string().min(1).default('file:./data/capsulink.db'),
  LIBSQL_AUTH_TOKEN: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  LIBSQL_SYNC_URL: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  PUBLIC_BASE_URL: z
    .string()
    .url()
    .default('http://localhost:5173')
    .transform((value) => value.replace(/\/+$/, '')),
  DATA_DIR: z.string().min(1).default('./data'),
  UPLOAD_DIR: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined),
  MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(100 * 1024 * 1024),
  MAX_URL_LENGTH: z.coerce.number().int().positive().default(2048),
  DEFAULT_CODE_LENGTH: z.coerce.number().int().min(4).max(32).default(6),
  HTML_PREVIEW_ALLOW_SCRIPTS: booleanDefault('0'),
  RATE_LIMIT_ENABLED: booleanDefault('1'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  TRUST_PROXY: booleanDefault('0'),
})

export type Env = z.infer<typeof EnvSchema>

export interface AppConfig {
  nodeEnv: Env['NODE_ENV']
  publicBaseUrl: string
  corsOrigins: string[]
  dataDir: string
  uploadDir: string
  tmpDir: string
  maxUploadBytes: number
  maxUrlLength: number
  defaultCodeLength: number
  htmlScriptsEnabled: boolean
  rateLimit: {
    enabled: boolean
    windowMs: number
    max: number
  }
  trustProxy: boolean
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source)
  if (!parsed.success) {
    console.error('Invalid environment configuration', parsed.error.issues)
    throw new Error('Invalid environment configuration')
  }
  return parsed.data
}

export function toAppConfig(input: Env): AppConfig {
  const dataDir = resolve(input.DATA_DIR)
  const uploadDir = input.UPLOAD_DIR ? resolve(input.UPLOAD_DIR) : join(dataDir, 'uploads')

  return {
    nodeEnv: input.NODE_ENV,
    publicBaseUrl: input.PUBLIC_BASE_URL,
    corsOrigins: input.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    dataDir,
    uploadDir,
    tmpDir: join(dataDir, 'tmp'),
    maxUploadBytes: input.MAX_UPLOAD_BYTES,
    maxUrlLength: input.MAX_URL_LENGTH,
    defaultCodeLength: input.DEFAULT_CODE_LENGTH,
    htmlScriptsEnabled: input.HTML_PREVIEW_ALLOW_SCRIPTS,
    rateLimit: {
      enabled: input.RATE_LIMIT_ENABLED,
      windowMs: input.RATE_LIMIT_WINDOW_MS,
      max: input.RATE_LIMIT_MAX,
    },
    trustProxy: input.TRUST_PROXY,
  }
}

export const env = readEnv()
