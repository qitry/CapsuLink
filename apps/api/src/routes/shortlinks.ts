import type { Client } from '@libsql/client'
import { resolveLocale, translate, type Locale } from '@capsulink/shared'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { getCookie } from 'hono/cookie'
import type { LinkCache } from '../services/cache'
import { recordVisit } from '../services/analytics'
import { getLinkRecord } from '../services/links'
import { isExpired } from '../services/urls'
import { pageHeaders } from '../views/layout'
import {
  renderErrorPage,
  renderExpiredPage,
  renderInterstitialPage,
  renderNotFoundPage,
} from '../views/pages'

function localeFor(context: Context): Locale {
  const query = context.req.query('lang')
  const cookie = getCookie(context, 'capsulink_locale')
  return resolveLocale(query ?? cookie ?? context.req.header('accept-language'))
}

function background(context: Context, promise: Promise<unknown>): void {
  const safe = promise.catch(() => undefined)
  try {
    context.executionCtx.waitUntil(safe)
  } catch {
    void safe
  }
}

function notFound(context: Context, locale: Locale) {
  return context.html(renderNotFoundPage(locale), 404, pageHeaders(locale))
}

function expired(context: Context, locale: Locale) {
  return context.html(renderExpiredPage(locale), 410, pageHeaders(locale))
}

function databaseError(context: Context, locale: Locale) {
  return context.html(
    renderErrorPage(
      503,
      translate(locale, 'error.databaseNotConfigured'),
      translate(locale, 'form.databaseUnavailable'),
      locale,
    ),
    503,
    pageHeaders(locale),
  )
}

export function shortLinksRoute(db: Client | null, cache: LinkCache) {
  const route = new Hono()

  route.get('/:code', async (context) => {
    const locale = localeFor(context)
    if (!db) {
      return databaseError(context, locale)
    }

    const code = context.req.param('code')
    const record = await getLinkRecord(db, cache, code)
    if (!record) {
      return notFound(context, locale)
    }
    if (isExpired(record.expiresAt)) {
      await cache.delete(code)
      return expired(context, locale)
    }

    background(context, recordVisit(db, record, context.req.raw))

    if (record.interstitial) {
      return context.html(renderInterstitialPage(record, locale), 200, pageHeaders(locale))
    }

    context.header('Cache-Control', 'no-store')
    context.header('Referrer-Policy', 'no-referrer')
    return context.redirect(record.targetUrl, 302)
  })

  route.get('/:code/go', async (context) => {
    const locale = localeFor(context)
    if (!db) {
      return databaseError(context, locale)
    }

    const code = context.req.param('code')
    const record = await getLinkRecord(db, cache, code)
    if (!record) {
      return notFound(context, locale)
    }
    if (isExpired(record.expiresAt)) {
      return expired(context, locale)
    }

    context.header('Cache-Control', 'no-store')
    context.header('Referrer-Policy', 'no-referrer')
    return context.redirect(record.targetUrl, 302)
  })

  return route
}
