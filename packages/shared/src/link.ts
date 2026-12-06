import { z } from 'zod'

export const SHORT_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export const MIN_CODE_LENGTH = 4
export const MAX_CODE_LENGTH = 32
export const DEFAULT_CODE_LENGTH = 6
export const MAX_URL_LENGTH = 2048

export const ShortCodeSchema = z
  .string()
  .trim()
  .regex(
    new RegExp(`^[A-Za-z0-9]{${MIN_CODE_LENGTH},${MAX_CODE_LENGTH}}$`),
    `Code must be ${MIN_CODE_LENGTH}-${MAX_CODE_LENGTH} characters: A-Z, a-z, 0-9`,
  )

export const OptionalShortCodeSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  ShortCodeSchema.optional(),
)

export const ExpiresAtSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid expiry date')
  .nullable()

export const OptionalExpiresAtSchema = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  ExpiresAtSchema.optional(),
)

export const CreateUrlLinkInputSchema = z.object({
  url: z.string().trim().min(1).max(MAX_URL_LENGTH),
  code: OptionalShortCodeSchema,
  interstitial: z.boolean().default(false),
  expiresAt: OptionalExpiresAtSchema,
})

export const LinkSchema = z.object({
  code: z.string(),
  title: z.string(),
  shortUrl: z.string(),
  shortPath: z.string(),
  targetUrl: z.string(),
  interstitial: z.boolean(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
})

export const CreateLinkResponseSchema = z.object({
  link: LinkSchema,
})

export const PublicConfigSchema = z.object({
  publicBaseUrl: z.string(),
  maxUrlLength: z.number().int(),
  defaultCodeLength: z.number().int(),
  databaseConfigured: z.boolean(),
  databaseMigrated: z.boolean(),
  authRequired: z.boolean(),
})

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type CreateUrlLinkInput = z.infer<typeof CreateUrlLinkInputSchema>
export type Link = z.infer<typeof LinkSchema>
export type CreateLinkResponse = z.infer<typeof CreateLinkResponseSchema>
export type PublicConfig = z.infer<typeof PublicConfigSchema>
export type ApiError = z.infer<typeof ApiErrorSchema>
