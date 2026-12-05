import { html } from 'hono/html'
import type { LinkRecord } from '../db/links'
import type { AppConfig } from '../env'
import { formatBytes, formatDateTime } from '../lib/format'
import { isAudioMime, isHtmlMime, isImageMime, isSvgMime, isVideoMime } from '../services/storage'
import { renderPage } from './layout'

function fileIcon() {
  return html`<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
  </svg>`
}

export function renderErrorPage(statusCode: number, title: string, message: string) {
  return renderPage({
    title,
    body: html`
      <section class="card">
        <p class="status-code">${statusCode}</p>
        <h1>${title}</h1>
        <p>${message}</p>
        <div class="actions">
          <a class="button" href="/">返回 CapsuLink</a>
        </div>
      </section>
    `,
  })
}

export function renderNotFoundPage() {
  return renderErrorPage(404, '这个 CapsuLink 不存在', '短链可能输入有误，或者已经被删除。')
}

export function renderExpiredPage() {
  return renderErrorPage(410, '这个 CapsuLink 已过期', '创建者设置了有效期，这个分享入口已经失效。')
}

export function renderInterstitialPage(record: LinkRecord) {
  const targetUrl = record.targetUrl ?? ''
  let host = '外部链接'
  try {
    host = new URL(targetUrl).hostname || host
  } catch {
    // Keep the fallback label.
  }

  return renderPage({
    title: '即将离开 CapsuLink',
    body: html`
      <section class="card">
        <p class="eyebrow">External link</p>
        <h1>即将离开 CapsuLink</h1>
        <p>你即将访问一个外部链接，请确认目标地址。CapsuLink 不会检查目标网站的内容。</p>
        <div class="url">${targetUrl}</div>
        <div class="meta">
          <span class="chip">目标：${host}</span>
          <span class="chip">中继页：已开启</span>
        </div>
        <div class="actions">
          <a class="button" href="/s/${record.code}/go" rel="noreferrer">继续访问</a>
          <a class="button secondary" href="/">返回 CapsuLink</a>
        </div>
      </section>
    `,
  })
}

function previewBlock(record: LinkRecord, config: AppConfig) {
  const rawUrl = `/s/${record.code}/raw`

  if (isHtmlMime(record.mimeType)) {
    const iframe = config.htmlScriptsEnabled
      ? html`<iframe
          src="${rawUrl}"
          sandbox="allow-scripts"
          referrerpolicy="no-referrer"
          title="${record.title}"
        ></iframe>`
      : html`<iframe src="${rawUrl}" referrerpolicy="no-referrer" title="${record.title}"></iframe>`

    return html`
      <div class="preview">${iframe}</div>
      <p class="notice">
        HTML 在隔离预览中打开${config.htmlScriptsEnabled ? '，脚本已允许运行' : '，脚本已禁用'}。
        它无法访问 CapsuLink 的登录状态或本地存储。如果预览没有显示，请使用“在新标签页打开”。
      </p>
    `
  }

  if (isImageMime(record.mimeType) || isSvgMime(record.mimeType)) {
    return html`
      <div class="preview">
        <img src="${rawUrl}" alt="${record.title}" />
      </div>
    `
  }

  if (isVideoMime(record.mimeType)) {
    return html`
      <div class="preview">
        <video controls preload="metadata" src="${rawUrl}"></video>
      </div>
    `
  }

  if (isAudioMime(record.mimeType)) {
    return html`
      <div class="preview">
        <audio controls preload="metadata" src="${rawUrl}"></audio>
      </div>
    `
  }

  return html`
    <div class="preview">
      <div class="file-fallback">
        <div>
          ${fileIcon()}
          <div>该文件类型不支持在线预览，请下载后查看。</div>
        </div>
      </div>
    </div>
  `
}

export function renderFilePage(record: LinkRecord, config: AppConfig) {
  const mimeType = record.mimeType ?? 'application/octet-stream'
  const size = record.size === null ? '未知大小' : formatBytes(record.size)

  return renderPage({
    title: record.title,
    body: html`
      <section class="card">
        <p class="eyebrow">CapsuShare link</p>
        <h1>${record.title}</h1>
        <p>这个 CapsuLink 指向一个用户分享的文件。下载前请确认来源可信。</p>
        ${previewBlock(record, config)}
        <div class="meta">
          <span class="chip">${mimeType}</span>
          <span class="chip">${size}</span>
          <span class="chip">过期：${formatDateTime(record.expiresAt)}</span>
          <span class="chip">中继页：${record.interstitial ? '已开启' : '已关闭'}</span>
        </div>
        <div class="actions">
          <a class="button" href="/s/${record.code}/download">下载文件</a>
          ${
            isHtmlMime(record.mimeType) || isSvgMime(record.mimeType)
              ? html`<a class="button secondary" href="/s/${record.code}/raw" rel="noreferrer"
                  >在新标签页打开</a
                >`
              : ''
          }
          <a class="button secondary" href="/">返回 CapsuLink</a>
        </div>
      </section>
    `,
  })
}
