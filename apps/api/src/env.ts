import { z } from 'zod'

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
})

export type Env = z.infer<typeof EnvSchema>

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source)
  if (!parsed.success) {
    console.error('Invalid environment configuration', parsed.error.issues)
    throw new Error('Invalid environment configuration')
  }
  return parsed.data
}

export const env = readEnv()
