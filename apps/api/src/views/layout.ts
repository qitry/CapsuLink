import { html, raw } from 'hono/html'
import type { HtmlEscapedString } from 'hono/utils/html'
import type { Locale } from '@capsulink/shared'

type HtmlContent = HtmlEscapedString | Promise<HtmlEscapedString>

const styles = `
  :root {
    color-scheme: light;
    --bg: #ffffff;
    --surface: #fafafa;
    --text: #0a0a0a;
    --muted: #737373;
    --border: #e5e5e5;
    --accent: #0a0a0a;
    --accent-text: #ffffff;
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
  .shell { width: min(720px, 100%); margin: 0 auto; padding: 28px 20px 56px; }
  .brand { display: inline-flex; align-items: center; gap: 9px; text-decoration: none; font-weight: 600; letter-spacing: -0.01em; }
  .logo {
    display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px;
    background: var(--accent); color: var(--accent-text); font-size: 12px; font-weight: 700;
  }
  .card {
    margin-top: 24px; padding: clamp(20px, 4vw, 32px);
    border: 1px solid var(--border); border-radius: 8px; background: var(--bg);
  }
  h1 { margin: 0; font-size: clamp(24px, 4.5vw, 32px); line-height: 1.2; letter-spacing: -0.03em; }
  p { margin: 10px 0 0; color: var(--muted); }
  .url {
    margin-top: 16px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 6px;
    background: var(--surface); font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px; word-break: break-all; color: var(--text);
  }
  .meta { margin-top: 12px; color: var(--muted); font-size: 12px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
  .button {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 40px; padding: 0 16px; border: 1px solid transparent; border-radius: 6px;
    background: var(--accent); color: var(--accent-text); text-decoration: none; font: inherit;
    font-size: 13px; font-weight: 600; cursor: pointer;
  }
  .button.secondary { background: transparent; color: var(--text); border-color: var(--border); }
  .status-code { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #0a0a0a;
      --surface: #171717;
      --text: #fafafa;
      --muted: #a3a3a3;
      --border: #2e2e2e;
      --accent: #fafafa;
      --accent-text: #0a0a0a;
    }
  }
  @media (max-width: 520px) {
    .shell { padding: 20px 14px 44px; }
    .actions .button { width: 100%; }
  }
`

export function pageHeaders(locale: Locale) {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Language': locale,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy':
      "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'",
    'X-Frame-Options': 'SAMEORIGIN',
  } as const
}

export function renderPage(input: { title: string; body: HtmlContent; locale: Locale }) {
  return html`<!doctype html>
    <html lang="${input.locale}">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="robots" content="noindex,nofollow" />
        <meta name="theme-color" content="#ffffff" />
        <title>${input.title} · CapsuLink</title>
        <style>
          ${raw(styles)}
        </style>
      </head>
      <body>
        <main class="shell">
          <a class="brand" href="/">
            <span class="logo">CL</span>
            <span>CapsuLink</span>
          </a>
          ${input.body}
        </main>
      </body>
    </html>`
}
