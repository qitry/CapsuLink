import { describe, expect, it } from 'vite-plus/test'
import { parseUserAgent } from '../src/lib/userAgent'

describe('user agent parsing', () => {
  it('detects Chrome on macOS', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    )
    expect(result).toEqual({
      browser: 'Chrome',
      browserVersion: '120.0.0.0',
      os: 'macOS',
      osVersion: '10.15.7',
      deviceType: 'desktop',
    })
  })

  it('detects Safari on iOS', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Version/17.2 Mobile/15E148 Safari/604.1',
    )
    expect(result).toMatchObject({
      browser: 'Safari',
      browserVersion: '17.2',
      os: 'iOS',
      osVersion: '17.2',
      deviceType: 'mobile',
    })
  })

  it('detects Edge before Chrome', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.91',
    )
    expect(result).toMatchObject({
      browser: 'Edge',
      browserVersion: '120.0.2210.91',
      os: 'Windows',
      osVersion: '10/11',
      deviceType: 'desktop',
    })
  })

  it('detects Android tablets and bots', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36',
      ),
    ).toMatchObject({ os: 'Android', deviceType: 'tablet' })

    expect(parseUserAgent('Googlebot/2.1 (+http://www.google.com/bot.html)')).toMatchObject({
      browser: 'Bot',
      deviceType: 'bot',
    })
  })

  it('handles empty user agents', () => {
    expect(parseUserAgent('')).toEqual({
      browser: 'Unknown',
      browserVersion: '',
      os: 'Unknown',
      osVersion: '',
      deviceType: 'unknown',
    })
  })
})
