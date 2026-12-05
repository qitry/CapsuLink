import type { Client } from '@libsql/client'
import type { LinkRecord } from '../db/links'
import { insertAccess } from '../db/analytics'
import { parseUserAgent } from '../lib/userAgent'

interface CloudflareGeo {
  country?: string
  region?: string
  city?: string
  continent?: string
  timezone?: string
  colo?: string
  latitude?: string
  longitude?: string
  asn?: number
  asOrganization?: string
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function countryFrom(request: Request, cf: CloudflareGeo | undefined): string | null {
  const cfCode = cf?.country?.trim()
  const code =
    cfCode && cfCode.toUpperCase() !== 'XX' ? cfCode : request.headers.get('cf-ipcountry')?.trim()
  if (!code || code.toUpperCase() === 'XX') {
    return null
  }
  return code.toUpperCase()
}

function optionalNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === '') {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function referrerHost(referrer: string, currentHost: string): string {
  if (!referrer) {
    return 'direct'
  }
  try {
    const host = new URL(referrer).hostname.toLowerCase()
    return host === currentHost.toLowerCase() ? 'direct' : host
  } catch {
    return 'direct'
  }
}

async function visitorHash(ip: string, userAgent: string): Promise<string> {
  const data = new TextEncoder().encode(`${ip}|${userAgent}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function recordVisit(db: Client, record: LinkRecord, request: Request): Promise<void> {
  const userAgent = (request.headers.get('user-agent') ?? '').slice(0, 512)
  const ip =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  const referrer = (request.headers.get('referer') ?? '').slice(0, 1024)
  const currentHost = new URL(request.url).host
  const cf = (request as Request & { cf?: CloudflareGeo }).cf
  const parsed = parseUserAgent(userAgent)
  const accessedAt = new Date().toISOString()

  await insertAccess(db, {
    id: crypto.randomUUID(),
    linkId: record.id,
    code: record.code,
    accessedAt,
    path: new URL(request.url).pathname.slice(0, 512),
    country: countryFrom(request, cf),
    region: optional(cf?.region),
    city: optional(cf?.city),
    colo: optional(cf?.colo),
    timezone: optional(cf?.timezone),
    continent: optional(cf?.continent),
    latitude: optionalNumber(cf?.latitude),
    longitude: optionalNumber(cf?.longitude),
    asn: optionalNumber(cf?.asn),
    asOrganization: optional(cf?.asOrganization),
    referrer: referrer || null,
    referrerHost: referrerHost(referrer, currentHost),
    browser: parsed.browser,
    browserVersion: parsed.browserVersion,
    os: parsed.os,
    osVersion: parsed.osVersion,
    deviceType: parsed.deviceType,
    userAgent,
    visitorHash: await visitorHash(ip, userAgent),
  })
}
