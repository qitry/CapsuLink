import type { LinkRecord } from '../db/links'

export interface LinkCache {
  get(code: string): Promise<LinkRecord | null>
  put(code: string, link: LinkRecord): Promise<void>
  delete(code: string): Promise<void>
  getMiss(code: string): Promise<boolean>
  putMiss(code: string): Promise<void>
}

const LINK_TTL_SECONDS = 60
const MISS_TTL_SECONDS = 10

function linkKey(code: string): string {
  return `v1:link:${code}`
}

function missKey(code: string): string {
  return `v1:miss:${code}`
}

export class KvLinkCache implements LinkCache {
  constructor(private readonly kv: KVNamespace) {}

  async get(code: string): Promise<LinkRecord | null> {
    try {
      const value = await this.kv.get(linkKey(code))
      if (!value) {
        return null
      }
      const parsed: unknown = JSON.parse(value)
      if (typeof parsed !== 'object' || parsed === null || !('code' in parsed)) {
        return null
      }
      return parsed as LinkRecord
    } catch {
      return null
    }
  }

  async put(code: string, link: LinkRecord): Promise<void> {
    await this.kv.put(linkKey(code), JSON.stringify(link), {
      expirationTtl: LINK_TTL_SECONDS,
    })
    await this.kv.delete(missKey(code))
  }

  async delete(code: string): Promise<void> {
    await this.kv.delete(linkKey(code))
  }

  async getMiss(code: string): Promise<boolean> {
    try {
      return (await this.kv.get(missKey(code))) !== null
    } catch {
      return false
    }
  }

  async putMiss(code: string): Promise<void> {
    await this.kv.put(missKey(code), '1', {
      expirationTtl: MISS_TTL_SECONDS,
    })
  }
}

export class MemoryLinkCache implements LinkCache {
  private readonly links = new Map<string, LinkRecord>()
  private readonly misses = new Set<string>()

  async get(code: string): Promise<LinkRecord | null> {
    return this.links.get(code) ?? null
  }

  async put(code: string, link: LinkRecord): Promise<void> {
    this.links.set(code, link)
    this.misses.delete(code)
  }

  async delete(code: string): Promise<void> {
    this.links.delete(code)
  }

  async getMiss(code: string): Promise<boolean> {
    return this.misses.has(code)
  }

  async putMiss(code: string): Promise<void> {
    this.misses.add(code)
  }
}
