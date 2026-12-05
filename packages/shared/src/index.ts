import { z } from 'zod'

export const APP_NAME = 'CapsuLink'
export const APP_VERSION = '0.1.0'

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  db: z.enum(['ok', 'error']),
  version: z.string(),
  timestamp: z.string(),
})

export type HealthResponse = z.infer<typeof HealthResponseSchema>

export * from './link'
export * from './admin'
export * from './i18n'
