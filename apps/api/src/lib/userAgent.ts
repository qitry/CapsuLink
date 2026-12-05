export interface UserAgentInfo {
  browser: string
  browserVersion: string
  os: string
  osVersion: string
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'bot' | 'unknown'
}

const BOT_PATTERN = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headlesschrome/i

function versionOf(userAgent: string, pattern: RegExp): string {
  const match = userAgent.match(pattern)
  return match?.[1] ?? ''
}

function parseOs(userAgent: string): { os: string; osVersion: string } {
  const windows = versionOf(userAgent, /Windows NT ([\d.]+)/)
  if (windows) {
    return { os: 'Windows', osVersion: windows === '10.0' ? '10/11' : windows }
  }

  const mac = versionOf(userAgent, /Mac OS X ([\d_]+)/)
  if (mac) {
    return { os: 'macOS', osVersion: mac.replaceAll('_', '.') }
  }

  const ios = versionOf(userAgent, /(?:iPhone|iPad).*?OS ([\d_]+)/)
  if (ios) {
    return { os: 'iOS', osVersion: ios.replaceAll('_', '.') }
  }

  const android = versionOf(userAgent, /Android ([\d.]+)/)
  if (android) {
    return { os: 'Android', osVersion: android }
  }

  const chromeOs = versionOf(userAgent, /CrOS [^)]+ ([\d.]+)/)
  if (chromeOs) {
    return { os: 'Chrome OS', osVersion: chromeOs }
  }

  if (/Linux/i.test(userAgent)) {
    return { os: 'Linux', osVersion: '' }
  }

  return { os: 'Unknown', osVersion: '' }
}

function parseBrowser(userAgent: string): { browser: string; browserVersion: string } {
  const edge = versionOf(userAgent, /Edg(?:A|iOS)?\/([\d.]+)/)
  if (edge) {
    return { browser: 'Edge', browserVersion: edge }
  }

  const opera = versionOf(userAgent, /OPR\/([\d.]+)/)
  if (opera) {
    return { browser: 'Opera', browserVersion: opera }
  }

  const samsung = versionOf(userAgent, /SamsungBrowser\/([\d.]+)/)
  if (samsung) {
    return { browser: 'Samsung Internet', browserVersion: samsung }
  }

  const chrome = versionOf(userAgent, /Chrome\/([\d.]+)/)
  if (chrome) {
    return { browser: 'Chrome', browserVersion: chrome }
  }

  const firefox = versionOf(userAgent, /Firefox\/([\d.]+)/)
  if (firefox) {
    return { browser: 'Firefox', browserVersion: firefox }
  }

  const safari = versionOf(userAgent, /Version\/([\d.]+).*Safari/)
  if (safari) {
    return { browser: 'Safari', browserVersion: safari }
  }

  const curl = versionOf(userAgent, /curl\/([\d.]+)/)
  if (curl) {
    return { browser: 'curl', browserVersion: curl }
  }

  const wget = versionOf(userAgent, /Wget\/([\d.]+)/)
  if (wget) {
    return { browser: 'Wget', browserVersion: wget }
  }

  return { browser: 'Unknown', browserVersion: '' }
}

function parseDeviceType(userAgent: string, isBot: boolean): UserAgentInfo['deviceType'] {
  if (!userAgent) {
    return 'unknown'
  }
  if (isBot) {
    return 'bot'
  }
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent)) {
    return 'tablet'
  }
  if (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent)) {
    return 'tablet'
  }
  if (/Mobi|iPhone|iPod|Android/i.test(userAgent)) {
    return 'mobile'
  }
  return 'desktop'
}

export function parseUserAgent(userAgent: string): UserAgentInfo {
  const isBot = BOT_PATTERN.test(userAgent)
  const { browser, browserVersion } = isBot
    ? { browser: 'Bot', browserVersion: '' }
    : parseBrowser(userAgent)
  const { os, osVersion } = parseOs(userAgent)

  return {
    browser,
    browserVersion,
    os,
    osVersion,
    deviceType: parseDeviceType(userAgent, isBot),
  }
}
