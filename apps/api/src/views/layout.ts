import { html, raw } from 'hono/html'
import type { HtmlEscapedString } from 'hono/utils/html'

type HtmlContent = HtmlEscapedString | Promise<HtmlEscapedString>

const styles = `
  :root {
    color-scheme: light;
    --bg: #fafaf9;
    --surface: #ffffff;
    --surface-soft: #f5f5f4;
    --text: #1c1917;
    --muted: #78716c;
    --border: #e7e5e4;
    --accent: #1c1917;
    --accent-text: #fafaf9;
    --danger: #b45309;
  }
  * { box-sizing: border-box; }
  html { background: var(--bg); }
  body {
    margin: 0;
    min-width: 320px;
    background: var(--bg);
    color: var(--text);
    font-family: "HarmonyOS Sans SC", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    line-height: 1.6;
  }
  a { color: inherit; }
  .shell { width: min(760px, 100%); margin: 0 auto; padding: 28px 20px 64px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; font-weight: 650; letter-spacing: -0.01em; }
  .logo {
    display: grid; place-items: center; width: 38px; height: 38px; border-radius: 15px;
    background: var(--accent); color: var(--accent-text); font-size: 13px; font-weight: 700;
  }
  .brand small { color: var(--muted); font-weight: 500; }
  .card {
    margin-top: 28px; padding: clamp(22px, 5vw, 36px);
    border: 1px solid var(--border); border-radius: 26px; background: var(--surface);
    box-shadow: 0 1px 2px rgba(28, 25, 23, 0.04);
  }
  .eyebrow { margin: 0 0 8px; color: var(--muted); font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; }
  h1 { margin: 0; font-size: clamp(26px, 5vw, 36px); line-height: 1.2; letter-spacing: -0.03em; }
  h2 { margin: 0 0 8px; font-size: 18px; letter-spacing: -0.02em; }
  p { margin: 10px 0 0; color: var(--muted); }
  .url {
    margin-top: 18px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 14px;
    background: var(--surface-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px; word-break: break-all; color: var(--text);
  }
  .meta { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px;
    border: 1px solid var(--border); border-radius: 999px; color: var(--muted); font-size: 12px;
  }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
  .button {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 44px; padding: 0 20px; border: 1px solid transparent; border-radius: 999px;
    background: var(--accent); color: var(--accent-text); text-decoration: none; font: inherit;
    font-size: 14px; font-weight: 650; cursor: pointer;
  }
  .button.secondary { background: transparent; color: var(--text); border-color: var(--border); }
  .button.danger { background: var(--danger); color: #fff; }
  .notice {
    margin-top: 18px; padding: 12px 14px; border: 1px solid var(--border);
    border-radius: 14px; background: var(--surface-soft); color: var(--muted); font-size: 13px;
  }
  .preview {
    margin-top: 20px; overflow: hidden; border: 1px solid var(--border);
    border-radius: 18px; background: var(--surface-soft);
  }
  .preview img { display: block; width: 100%; max-height: 70vh; object-fit: contain; background: var(--surface-soft); }
  .preview video { display: block; width: 100%; max-height: 70vh; object-fit: contain; background: #000; }
  .preview audio { display: block; width: 100%; padding: 18px; }
  .preview iframe { display: block; width: 100%; height: min(70vh, 640px); border: 0; background: #fff; }
  .file-fallback { display: grid; place-items: center; min-height: 180px; padding: 24px; text-align: center; color: var(--muted); }
  .file-fallback svg { width: 48px; height: 48px; margin-bottom: 10px; color: var(--muted); }
  .footer { margin-top: 28px; color: var(--muted); font-size: 12px; text-align: center; }
  .status-code { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #161412;
      --surface: #1c1917;
      --surface-soft: #292524;
      --text: #fafaf9;
      --muted: #a8a29e;
      --border: #3f3a36;
      --accent: #fafaf9;
      --accent-text: #1c1917;
      --danger: #f59e0b;
    }
    .preview video { background: #000; }
  }
  @media (max-width: 520px) {
    .shell { padding: 20px 14px 48px; }
    .card { border-radius: 22px; }
    .actions .button { width: 100%; }
  }
`

export const pageHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'",
  'X-Frame-Options': 'SAMEORIGIN',
} as const

export function renderPage(input: { title: string; body: HtmlContent }) {
  return html`<!doctype html>
    <html lang="zh-CN">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="robots" content="noindex,nofollow" />
        <meta name="theme-color" content="#fafaf9" />
        <title>${input.title} · CapsuLink</title>
        <style>
          ${raw(styles)}
        </style>
      </head>
      <body>
        <main class="shell">
          <a class="brand" href="/">
            <span class="logo">CL</span>
            <span>CapsuLink <small>· CapsuShare</small></span>
          </a>
          ${input.body}
          <p class="footer">CapsuLink · 把链接和文件收进胶囊</p>
        </main>
      </body>
    </html>`
}
