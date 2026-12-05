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
    `短码只能包含 A-Z、a-z、0-9，长度 ${MIN_CODE_LENGTH}-${MAX_CODE_LENGTH} 位`,
  )

export const OptionalShortCodeSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  ShortCodeSchema.optional(),
)

export const ExpiresAtSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), '过期时间格式不正确')
  .nullable()

export const OptionalExpiresAtSchema = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  ExpiresAtSchema.optional(),
)

export const BooleanQuerySchema = z
  .enum(['0', '1', 'true', 'false'])
  .default('1')
  .transform((value) => value === '1' || value === 'true')

export const LinkKindSchema = z.enum(['url', 'file'])

export const CreateUrlLinkInputSchema = z.object({
  url: z.string().trim().min(1).max(MAX_URL_LENGTH),
  code: OptionalShortCodeSchema,
  interstitial: z.boolean().default(true),
  expiresAt: OptionalExpiresAtSchema,
})

export const CreateFileLinkOptionsSchema = z.object({
  code: OptionalShortCodeSchema,
  interstitial: BooleanQuerySchema,
  expiresAt: OptionalExpiresAtSchema,
})

export const LinkSchema = z.object({
  code: z.string(),
  kind: LinkKindSchema,
  title: z.string(),
  shortUrl: z.string(),
  shortPath: z.string(),
  targetUrl: z.string().nullable(),
  mimeType: z.string().nullable(),
  fileName: z.string().nullable(),
  size: z.number().int().nullable(),
  interstitial: z.boolean(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
})

export const CreateLinkResponseSchema = z.object({
  link: LinkSchema,
})

export const PublicConfigSchema = z.object({
  publicBaseUrl: z.string(),
  maxUploadBytes: z.number().int(),
  maxUrlLength: z.number().int(),
  defaultCodeLength: z.number().int(),
  htmlScriptsEnabled: z.boolean(),
})

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type LinkKind = z.infer<typeof LinkKindSchema>
export type CreateUrlLinkInput = z.infer<typeof CreateUrlLinkInputSchema>
export type CreateFileLinkOptions = z.infer<typeof CreateFileLinkOptionsSchema>
export type Link = z.infer<typeof LinkSchema>
export type CreateLinkResponse = z.infer<typeof CreateLinkResponseSchema>
export type PublicConfig = z.infer<typeof PublicConfigSchema>
export type ApiError = z.infer<typeof ApiErrorSchema>
