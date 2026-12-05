import { html } from 'hono/html'
import { translate, type Locale } from '@capsulink/shared'
import type { LinkRecord } from '../db/links'
import { renderPage } from './layout'

function formatExpiry(locale: Locale, value: string | null): string {
  if (!value) {
    return translate(locale, 'form.expiryNever')
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

export function renderErrorPage(
  statusCode: number,
  title: string,
  message: string,
  locale: Locale,
) {
  return renderPage({
    locale,
    title,
    body: html`
      <section class="card">
        <p class="status-code">${statusCode}</p>
        <h1>${title}</h1>
        <p>${message}</p>
        <div class="actions">
          <a class="button" href="/">${translate(locale, 'page.backHome')}</a>
        </div>
      </section>
    `,
  })
}

export function renderNotFoundPage(locale: Locale) {
  return renderErrorPage(
    404,
    translate(locale, 'page.notFoundTitle'),
    translate(locale, 'page.notFoundBody'),
    locale,
  )
}

export function renderExpiredPage(locale: Locale) {
  return renderErrorPage(
    410,
    translate(locale, 'page.expiredTitle'),
    translate(locale, 'page.expiredBody'),
    locale,
  )
}

export function renderInterstitialPage(record: LinkRecord, locale: Locale) {
  return renderPage({
    locale,
    title: translate(locale, 'page.interstitialTitle'),
    body: html`
      <section class="card">
        <h1>${translate(locale, 'page.interstitialTitle')}</h1>
        <p>${translate(locale, 'page.interstitialBody')}</p>
        <div class="url">${record.targetUrl}</div>
        <p class="meta">
          ${translate(locale, 'result.expires', {
            value: formatExpiry(locale, record.expiresAt),
          })}
        </p>
        <div class="actions">
          <a class="button" href="/s/${record.code}/go" rel="noreferrer">
            ${translate(locale, 'page.continue')}
          </a>
          <a class="button secondary" href="/">${translate(locale, 'page.back')}</a>
        </div>
      </section>
    `,
  })
}
