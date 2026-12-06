import { z } from 'zod'

export const AdminLinkSchema = z.object({
  code: z.string(),
  targetUrl: z.string(),
  title: z.string(),
  shortUrl: z.string(),
  interstitial: z.boolean(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
  accessCount: z.number().int(),
  lastAccessedAt: z.string().nullable(),
})

export const AdminLinksResponseSchema = z.object({
  links: z.array(AdminLinkSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
})

export const AccessRecordSchema = z.object({
  id: z.string(),
  code: z.string(),
  accessedAt: z.string(),
  path: z.string().nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
  city: z.string().nullable(),
  colo: z.string().nullable(),
  timezone: z.string().nullable(),
  continent: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  asn: z.number().nullable(),
  asOrganization: z.string().nullable(),
  referrer: z.string().nullable(),
  referrerHost: z.string().nullable(),
  browser: z.string().nullable(),
  browserVersion: z.string().nullable(),
  os: z.string().nullable(),
  osVersion: z.string().nullable(),
  deviceType: z.string().nullable(),
})

export const AnalyticsResponseSchema = z.object({
  range: z.object({
    days: z.number().int(),
    from: z.string(),
    to: z.string(),
  }),
  summary: z.object({
    totalLinks: z.number().int(),
    totalVisits: z.number().int(),
    visitsInRange: z.number().int(),
    uniqueVisitors: z.number().int(),
    todayVisits: z.number().int(),
    lastVisitAt: z.string().nullable(),
  }),
  byDay: z.array(z.object({ date: z.string(), visits: z.number().int() })),
  byCountry: z.array(z.object({ country: z.string(), visits: z.number().int() })),
  byRegion: z.array(
    z.object({ region: z.string(), country: z.string(), visits: z.number().int() }),
  ),
  byCity: z.array(
    z.object({
      city: z.string(),
      region: z.string(),
      country: z.string(),
      visits: z.number().int(),
    }),
  ),
  byReferrer: z.array(z.object({ referrer: z.string(), visits: z.number().int() })),
  byBrowser: z.array(z.object({ browser: z.string(), visits: z.number().int() })),
  byOs: z.array(z.object({ os: z.string(), visits: z.number().int() })),
  byDevice: z.array(z.object({ device: z.string(), visits: z.number().int() })),
  byHour: z.array(z.object({ hour: z.number().int(), visits: z.number().int() })),
  byLink: z.array(z.object({ code: z.string(), title: z.string(), visits: z.number().int() })),
  recent: z.array(AccessRecordSchema),
})

export const AdminLoginResponseSchema = z.object({
  ok: z.boolean(),
  authRequired: z.boolean(),
})

export const AdminDeleteResponseSchema = z.object({
  ok: z.boolean(),
})

export const MigrationResponseSchema = z.object({
  ok: z.boolean(),
  applied: z.array(z.string()),
})

export type AdminLink = z.infer<typeof AdminLinkSchema>
export type AdminLinksResponse = z.infer<typeof AdminLinksResponseSchema>
export type AccessRecord = z.infer<typeof AccessRecordSchema>
export type AnalyticsResponse = z.infer<typeof AnalyticsResponseSchema>
export type AdminLoginResponse = z.infer<typeof AdminLoginResponseSchema>
export type AdminDeleteResponse = z.infer<typeof AdminDeleteResponseSchema>
export type MigrationResponse = z.infer<typeof MigrationResponseSchema>
