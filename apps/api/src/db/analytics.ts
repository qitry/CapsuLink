import type { Client, Row } from '@libsql/client'
import type { AccessRecord, AdminLink } from '@capsulink/shared'

export interface AccessInput {
  id: string
  linkId: string
  code: string
  accessedAt: string
  path: string
  country: string | null
  region: string | null
  city: string | null
  colo: string | null
  timezone: string | null
  continent: string | null
  latitude: number | null
  longitude: number | null
  asn: number | null
  asOrganization: string | null
  referrer: string | null
  referrerHost: string | null
  browser: string
  browserVersion: string
  os: string
  osVersion: string
  deviceType: string
  userAgent: string
  visitorHash: string
}

function stringValue(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

function nullableString(value: unknown): string | null {
  return value === null || value === undefined || value === '' ? null : String(value)
}

function numberValue(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function mapAccess(row: Row): AccessRecord {
  return {
    id: stringValue(row.id),
    code: stringValue(row.code),
    accessedAt: stringValue(row.accessed_at),
    path: nullableString(row.path),
    country: nullableString(row.country),
    region: nullableString(row.region),
    city: nullableString(row.city),
    colo: nullableString(row.colo),
    timezone: nullableString(row.timezone),
    continent: nullableString(row.continent),
    latitude: nullableNumber(row.latitude),
    longitude: nullableNumber(row.longitude),
    asn: nullableNumber(row.asn),
    asOrganization: nullableString(row.as_organization),
    referrer: nullableString(row.referrer),
    referrerHost: nullableString(row.referrer_host),
    browser: nullableString(row.browser),
    browserVersion: nullableString(row.browser_version),
    os: nullableString(row.os),
    osVersion: nullableString(row.os_version),
    deviceType: nullableString(row.device_type),
  }
}

export async function insertAccess(db: Client, input: AccessInput): Promise<void> {
  await db.batch(
    [
      {
        sql: `
          INSERT INTO accesses (
            id, link_id, code, accessed_at, path, country, region, city, colo,
            timezone, continent, latitude, longitude, asn, as_organization,
            referrer, referrer_host, browser, browser_version, os, os_version,
            device_type, user_agent, visitor_hash
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          input.id,
          input.linkId,
          input.code,
          input.accessedAt,
          input.path,
          input.country,
          input.region,
          input.city,
          input.colo,
          input.timezone,
          input.continent,
          input.latitude,
          input.longitude,
          input.asn,
          input.asOrganization,
          input.referrer,
          input.referrerHost,
          input.browser,
          input.browserVersion,
          input.os,
          input.osVersion,
          input.deviceType,
          input.userAgent,
          input.visitorHash,
        ],
      },
      {
        sql: `
          UPDATE links
          SET access_count = access_count + 1, last_accessed_at = ?
          WHERE id = ?
        `,
        args: [input.accessedAt, input.linkId],
      },
    ],
    'write',
  )
}

export async function deleteAccessesByLinkId(db: Client, linkId: string): Promise<void> {
  await db.execute({ sql: 'DELETE FROM accesses WHERE link_id = ?', args: [linkId] })
}

export async function listAdminLinks(
  db: Client,
  input: { limit: number; offset: number; query: string },
): Promise<{ links: AdminLink[]; total: number }> {
  const query = input.query.trim()
  const like = query ? `%${query}%` : null
  const where = like ? 'WHERE code LIKE ? OR target_url LIKE ? OR title LIKE ?' : ''
  const filterArgs = like ? [like, like, like] : []

  const countResult = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM links ${where}`,
    args: filterArgs,
  })
  const result = await db.execute({
    sql: `
      SELECT
        code, target_url, title, interstitial, expires_at, created_at,
        access_count, last_accessed_at
      FROM links
      ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `,
    args: [...filterArgs, input.limit, input.offset],
  })

  return {
    total: numberValue(countResult.rows[0]?.total),
    links: result.rows.map((row) => ({
      code: stringValue(row.code),
      targetUrl: stringValue(row.target_url),
      title: stringValue(row.title),
      shortUrl: '',
      interstitial: Number(row.interstitial) === 1,
      expiresAt: nullableString(row.expires_at),
      createdAt: stringValue(row.created_at),
      accessCount: numberValue(row.access_count),
      lastAccessedAt: nullableString(row.last_accessed_at),
    })),
  }
}

export async function getAnalyticsSummary(
  db: Client,
  input: { from: string; to: string; today: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const codeArgs = input.code ? [input.code] : []
  const rangeWhere = `accessed_at >= ? AND accessed_at <= ?${codeWhere}`
  const rangeArgs = [input.from, input.to, ...codeArgs]

  const [totalLinks, totalVisits, visitsInRange, uniqueVisitors, todayVisits, lastVisit] =
    await Promise.all([
      db.execute('SELECT COUNT(*) AS total FROM links'),
      db.execute('SELECT COALESCE(SUM(access_count), 0) AS total FROM links'),
      db.execute({
        sql: `SELECT COUNT(*) AS total FROM accesses WHERE ${rangeWhere}`,
        args: rangeArgs,
      }),
      db.execute({
        sql: `SELECT COUNT(DISTINCT visitor_hash) AS total FROM accesses WHERE ${rangeWhere}`,
        args: rangeArgs,
      }),
      db.execute({
        sql: `SELECT COUNT(*) AS total FROM accesses WHERE accessed_at >= ?${codeWhere}`,
        args: [input.today, ...codeArgs],
      }),
      db.execute({
        sql: `SELECT MAX(accessed_at) AS value FROM accesses WHERE ${rangeWhere}`,
        args: rangeArgs,
      }),
    ])

  return {
    totalLinks: numberValue(totalLinks.rows[0]?.total),
    totalVisits: numberValue(totalVisits.rows[0]?.total),
    visitsInRange: numberValue(visitsInRange.rows[0]?.total),
    uniqueVisitors: numberValue(uniqueVisitors.rows[0]?.total),
    todayVisits: numberValue(todayVisits.rows[0]?.total),
    lastVisitAt: nullableString(lastVisit.rows[0]?.value),
  }
}

export async function getByDay(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT substr(accessed_at, 1, 10) AS date, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY date
      ORDER BY date
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    date: stringValue(row.date),
    visits: numberValue(row.visits),
  }))
}

export async function getByCountry(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT COALESCE(NULLIF(country, ''), 'XX') AS country, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY country
      ORDER BY visits DESC
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    country: stringValue(row.country),
    visits: numberValue(row.visits),
  }))
}

export async function getByRegion(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT
        COALESCE(region, '') AS region,
        COALESCE(NULLIF(country, ''), 'XX') AS country,
        COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY region, country
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    region: stringValue(row.region),
    country: stringValue(row.country),
    visits: numberValue(row.visits),
  }))
}

export async function getByCity(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT
        COALESCE(city, '') AS city,
        COALESCE(region, '') AS region,
        COALESCE(NULLIF(country, ''), 'XX') AS country,
        COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY city, region, country
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    city: stringValue(row.city),
    region: stringValue(row.region),
    country: stringValue(row.country),
    visits: numberValue(row.visits),
  }))
}

export async function getByReferrer(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT COALESCE(NULLIF(referrer_host, ''), 'direct') AS referrer, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY referrer
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    referrer: stringValue(row.referrer),
    visits: numberValue(row.visits),
  }))
}

export async function getByBrowser(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT COALESCE(NULLIF(browser, ''), 'Unknown') AS browser, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY browser
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    browser: stringValue(row.browser),
    visits: numberValue(row.visits),
  }))
}

export async function getByOs(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT COALESCE(NULLIF(os, ''), 'Unknown') AS os, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY os
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    os: stringValue(row.os),
    visits: numberValue(row.visits),
  }))
}

export async function getByDevice(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT COALESCE(NULLIF(device_type, ''), 'unknown') AS device, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY device
      ORDER BY visits DESC
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    device: stringValue(row.device),
    visits: numberValue(row.visits),
  }))
}

export async function getByHour(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT CAST(substr(accessed_at, 12, 2) AS INTEGER) AS hour, COUNT(*) AS visits
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      GROUP BY hour
      ORDER BY hour
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    hour: numberValue(row.hour),
    visits: numberValue(row.visits),
  }))
}

export async function getByLink(
  db: Client,
  input: { from: string; to: string; code: string | null },
) {
  const codeWhere = input.code ? ' AND a.code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT a.code, l.title, COUNT(a.id) AS visits
      FROM accesses a
      LEFT JOIN links l ON l.id = a.link_id
      WHERE a.accessed_at >= ? AND a.accessed_at <= ?${codeWhere}
      GROUP BY a.code, l.title
      ORDER BY visits DESC
      LIMIT 50
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : [])],
  })
  return result.rows.map((row) => ({
    code: stringValue(row.code),
    title: stringValue(row.title),
    visits: numberValue(row.visits),
  }))
}

export async function listRecentAccesses(
  db: Client,
  input: { from: string; to: string; code: string | null; limit: number },
): Promise<AccessRecord[]> {
  const codeWhere = input.code ? ' AND code = ?' : ''
  const result = await db.execute({
    sql: `
      SELECT
        id, code, accessed_at, path, country, region, city, colo, timezone,
        continent, latitude, longitude, asn, as_organization, referrer,
        referrer_host, browser, browser_version, os, os_version, device_type
      FROM accesses
      WHERE accessed_at >= ? AND accessed_at <= ?${codeWhere}
      ORDER BY accessed_at DESC
      LIMIT ?
    `,
    args: [input.from, input.to, ...(input.code ? [input.code] : []), input.limit],
  })
  return result.rows.map(mapAccess)
}
