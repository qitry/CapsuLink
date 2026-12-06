import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { createApp } from '../src/app'
import { runMigrations } from '../src/db/migrate'
import type { AppConfig } from '../src/env'
import { MemoryLinkCache } from '../src/services/cache'

const PORT = Number(process.env.MOCK_PORT ?? 8787)
const BASE = `http://127.0.0.1:${PORT}`

const db = createClient({ url: ':memory:' })
const skipMigrations = process.env.MOCK_SKIP_MIGRATIONS === '1'
if (!skipMigrations) {
  await runMigrations(db, resolve('migrations'))
}

const adminToken = process.env.ADMIN_TOKEN?.trim() || undefined

const config: AppConfig = {
  publicBaseUrl: 'http://127.0.0.1:5173',
  corsOrigins: ['http://127.0.0.1:5173', 'http://localhost:5173'],
  databaseUrl: 'http://mock-db',
  databaseAuthToken: undefined,
  databaseConfigured: true,
  adminToken,
  authRequired: Boolean(adminToken),
  maxUrlLength: 2048,
  defaultCodeLength: 6,
  rateLimit: { enabled: false, windowMs: 60_000, max: 30 },
}

const kv = {
  store: new Map<string, string>(),
  async get(key: string) {
    return this.store.get(key) ?? null
  },
  async put(key: string, value: string) {
    this.store.set(key, String(value))
  },
  async delete(key: string) {
    this.store.delete(key)
  },
}

const app = createApp({
  db,
  config,
  cache: new MemoryLinkCache(),
  kv: kv as unknown as KVNamespace,
})

const ctx = {
  waitUntil(promise: Promise<unknown>) {
    void promise
  },
  passThroughOnException() {},
} as unknown as ExecutionContext

const env = {
  CACHE: kv as unknown as KVNamespace,
  ASSETS: {} as Fetcher,
  PUBLIC_BASE_URL: config.publicBaseUrl,
} as never

// Simulate Cloudflare geo metadata so local analytics has real-looking data.
const mockLocations = [
  {
    country: 'CN',
    region: 'Beijing',
    city: 'Beijing',
    continent: 'AS',
    timezone: 'Asia/Shanghai',
    colo: 'HKG',
    latitude: '39.9',
    longitude: '116.4',
    asn: 4134,
    asOrganization: 'China Telecom',
  },
  {
    country: 'US',
    region: 'California',
    city: 'San Francisco',
    continent: 'NA',
    timezone: 'America/Los_Angeles',
    colo: 'SFO',
    latitude: '37.7',
    longitude: '-122.4',
    asn: 15169,
    asOrganization: 'Google LLC',
  },
  {
    country: 'DE',
    region: 'Bavaria',
    city: 'Munich',
    continent: 'EU',
    timezone: 'Europe/Berlin',
    colo: 'FRA',
    latitude: '48.1',
    longitude: '11.5',
    asn: 3320,
    asOrganization: 'Deutsche Telekom',
  },
  {
    country: 'JP',
    region: 'Tokyo',
    city: 'Tokyo',
    continent: 'AS',
    timezone: 'Asia/Tokyo',
    colo: 'NRT',
    latitude: '35.6',
    longitude: '139.6',
    asn: 2516,
    asOrganization: 'KDDI',
  },
  {
    country: 'GB',
    region: 'England',
    city: 'London',
    continent: 'EU',
    timezone: 'Europe/London',
    colo: 'LHR',
    latitude: '51.5',
    longitude: '-0.1',
    asn: 2856,
    asOrganization: 'British Telecom',
  },
  {
    country: 'FR',
    region: 'Ile-de-France',
    city: 'Paris',
    continent: 'EU',
    timezone: 'Europe/Paris',
    colo: 'CDG',
    latitude: '48.8',
    longitude: '2.3',
    asn: 3215,
    asOrganization: 'Orange',
  },
  {
    country: 'BR',
    region: 'Sao Paulo',
    city: 'Sao Paulo',
    continent: 'SA',
    timezone: 'America/Sao_Paulo',
    colo: 'GRU',
    latitude: '-23.5',
    longitude: '-46.6',
    asn: 28573,
    asOrganization: 'Claro',
  },
  {
    country: 'IN',
    region: 'Maharashtra',
    city: 'Mumbai',
    continent: 'AS',
    timezone: 'Asia/Kolkata',
    colo: 'BOM',
    latitude: '19.0',
    longitude: '72.8',
    asn: 9498,
    asOrganization: 'BSNL',
  },
]
let mockVisitIndex = 0

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

function send(
  response: ServerResponse,
  status: number,
  headers: Record<string, string>,
  body?: Uint8Array | string,
) {
  response.writeHead(status, headers)
  response.end(body)
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', BASE)
    const headers = new Headers()
    for (const [name, value] of Object.entries(request.headers)) {
      if (value !== undefined) {
        headers.set(name, Array.isArray(value) ? value.join(', ') : value)
      }
    }

    const method = request.method ?? 'GET'
    const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(request)
    const bodyInit = body
      ? (body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer)
      : undefined
    const webRequest = new Request(url, {
      method,
      headers,
      ...(bodyInit ? { body: bodyInit } : {}),
    })

    if (url.pathname.startsWith('/s/')) {
      const mockCfHeader = request.headers['x-mock-cf']
      const mockCf =
        typeof mockCfHeader === 'string'
          ? mockCfHeader
          : JSON.stringify(mockLocations[mockVisitIndex++ % mockLocations.length])
      try {
        Object.defineProperty(webRequest, 'cf', { value: JSON.parse(mockCf) })
      } catch {
        // Ignore malformed mock CF metadata.
      }
    }

    const webResponse = await app.fetch(webRequest, env, ctx)
    const responseHeaders: Record<string, string> = {}
    webResponse.headers.forEach((value, name) => {
      responseHeaders[name] = value
    })
    const buffer = Buffer.from(await webResponse.arrayBuffer())
    send(response, webResponse.status, responseHeaders, buffer)
  } catch (error) {
    console.error(error)
    send(response, 500, { 'Content-Type': 'text/plain' }, 'mock server error')
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`CapsuLink mock API on ${BASE}${skipMigrations ? ' (migrations skipped)' : ''}`)
})
