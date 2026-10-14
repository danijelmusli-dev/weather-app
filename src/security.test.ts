import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import { contentSecurityPolicy, securityHeaders } from '../security-headers'
import vercelJson from '../vercel.json?raw'
import { API_ORIGINS } from './api/origins'

const modules = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// Comments may legitimately mention forbidden APIs; only real code is scanned.
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')

const appSources = Object.entries(modules)
  .filter(([path]) => !/\.test\.tsx?$/.test(path) && !path.startsWith('/src/test/'))
  .map(([path, code]): [string, string] => [path, stripComments(code)])

function offenders(pattern: RegExp, allowedIn: string[] = []) {
  return appSources
    .filter(([path, code]) => !allowedIn.includes(path) && pattern.test(code))
    .map(([path]) => path)
}

describe('source code guardrails', () => {
  it('finds the source files it is meant to scan', () => {
    expect(appSources.length).toBeGreaterThan(20)
  })

  it.each([
    ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
    ['innerHTML / outerHTML / insertAdjacentHTML', /\b(innerHTML|outerHTML|insertAdjacentHTML)\b/],
    ['document.write', /document\.write/],
    ['eval / new Function', /\beval\s*\(|new\s+Function\s*\(/],
    ['string timers', /set(Timeout|Interval)\s*\(\s*['"`]/],
    ['cookies', /document\.cookie/],
    ['postMessage', /postMessage/],
    ['window.open / location assignment', /window\.open|location\.(href|assign|replace)\s*[=(]/],
    ['console output', /\bconsole\./],
    ['hard-coded secrets', /(api[_-]?key|secret|password|bearer)\s*[:=]/i],
  ])('does not use %s', (_name, pattern) => {
    expect(offenders(pattern)).toEqual([])
  })

  it('touches browser storage only through lib/storage.ts', () => {
    expect(
      offenders(/\b(localStorage|sessionStorage|indexedDB)\b/, ['/src/lib/storage.ts']),
    ).toEqual([])
  })

  it('makes network requests only through api/http.ts', () => {
    expect(
      offenders(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/, [
        '/src/api/http.ts',
      ]),
    ).toEqual([])
  })

  it('opens every new-tab link with noopener noreferrer', () => {
    for (const [path, code] of appSources) {
      for (const tag of code.match(/<a\b[^>]*>/gs) ?? []) {
        if (/target=["']_blank["']/.test(tag)) {
          expect(tag, path).toMatch(
            /rel=["'][^"']*noopener[^"']*noreferrer|rel=["'][^"']*noreferrer[^"']*noopener/,
          )
        }
      }
    }
  })

  it('hard-codes https URLs only', () => {
    expect(offenders(/['"`]http:\/\//)).toEqual([])
  })
})

describe('schema parsing', () => {
  it('runs without generated code, so a strict CSP / Trusted Types never trips', async () => {
    const { z } = await import('zod')
    await import('./lib/schemas')
    expect(z.config().jitless).toBe(true)
  })
  it('imports the zod config before any schema is created', () => {
    const schemas = modules['/src/lib/schemas.ts']
    expect(schemas.indexOf("import './zodConfig'")).toBeGreaterThan(-1)
    expect(schemas.indexOf("import './zodConfig'")).toBeLessThan(schemas.indexOf('z.object'))
  })
})

describe('index.html', () => {
  it('has no inline scripts, inline styles or event-handler attributes', () => {
    expect(indexHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i)
    expect(indexHtml).not.toMatch(/<style\b/i)
    expect(indexHtml).not.toMatch(/\son\w+\s*=/i)
    expect(indexHtml).not.toMatch(/\sstyle\s*=/i)
  })
  it('loads nothing from third-party origins', () => {
    expect(indexHtml).not.toMatch(/(src|href)=["']https?:\/\//i)
  })
})

describe('Content-Security-Policy', () => {
  const directives = Object.fromEntries(
    contentSecurityPolicy.split(';').map((d) => {
      const [name, ...values] = d.trim().split(/\s+/)
      return [name, values]
    }),
  )

  it('never allows inline or eval code, wildcards or data: URIs', () => {
    expect(contentSecurityPolicy).not.toMatch(
      /unsafe-inline|unsafe-eval|unsafe-hashes|\*|data:|blob:/,
    )
  })
  it('limits connections to exactly the weather API origins', () => {
    expect(directives['connect-src']).toEqual([...API_ORIGINS])
  })
  it('blocks framing, plugins, base-tag and form hijacking', () => {
    expect(directives['frame-ancestors']).toEqual(["'none'"])
    expect(directives['object-src']).toEqual(["'none'"])
    expect(directives['base-uri']).toEqual(["'self'"])
    expect(directives['form-action']).toEqual(["'self'"])
  })
  it('restricts scripts to same-origin files and enforces Trusted Types', () => {
    expect(directives['script-src']).toEqual(["'self'"])
    expect(directives['require-trusted-types-for']).toEqual(["'script'"])
  })
})

describe('security headers', () => {
  it('only permits geolocation for this origin and disables other powerful features', () => {
    const policy = securityHeaders['Permissions-Policy']
    expect(policy).toContain('geolocation=(self)')
    for (const feature of ['camera', 'microphone', 'payment', 'usb']) {
      expect(policy).toContain(`${feature}=()`)
    }
  })
  it('vercel.json serves exactly the headers defined in security-headers.ts', () => {
    const config = JSON.parse(vercelJson) as {
      headers: { source: string; headers: { key: string; value: string }[] }[]
    }
    const global = config.headers.find((h) => h.source === '/(.*)')
    const served = Object.fromEntries(global?.headers.map((h) => [h.key, h.value]) ?? [])
    expect(served).toEqual(securityHeaders)
  })
})
