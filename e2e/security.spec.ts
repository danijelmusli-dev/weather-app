import { expect, test } from '@playwright/test'
import { mockWeatherApis, recordCspViolations } from './helpers'

test.describe('production build security', () => {
  test('serves the security headers on the document and on assets', async ({ page }) => {
    const response = await page.goto('/')
    const headers = response!.headers()
    expect(headers['content-security-policy']).toContain("default-src 'self'")
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBe('no-referrer')
    expect(headers['permissions-policy']).toContain('geolocation=(self)')
    expect(headers['cross-origin-opener-policy']).toBe('same-origin')
    expect(headers['x-frame-options']).toBe('DENY')
  })

  test('the full app flow runs with zero CSP violations and zero console errors', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    const violations = await recordCspViolations(page)
    await mockWeatherApis(page)

    await page.goto('/')
    await page.getByRole('combobox').fill('Zag')
    await page.getByRole('option', { name: /Zagreb/ }).click()
    await expect(page.getByLabel('Temperature')).toHaveText('13°')
    await page.getByRole('button', { name: /°F/ }).click()
    await expect(page.getByLabel('Temperature')).toHaveText('56°')

    expect(await violations()).toEqual([])
    expect(errors).toEqual([])
  })

  test('the policy is really enforced: inline script, raw HTML and foreign requests are blocked', async ({
    page,
  }) => {
    const violations = await recordCspViolations(page)
    await mockWeatherApis(page)
    await page.goto('/')

    const outcome = await page.evaluate(async () => {
      const w = window as unknown as { __pwned?: boolean }
      const result: Record<string, string> = {}

      // inline <script> injected into the DOM
      try {
        const script = document.createElement('script')
        script.textContent = 'window.__pwned = true' // Trusted Types refuses this assignment
        document.body.append(script)
      } catch {
        // blocked before it could run: this is the expected outcome
      }
      result.inlineScript = w.__pwned ? 'ran' : 'blocked'

      // request to a non-allowlisted origin
      try {
        await fetch('https://example.com/', { mode: 'no-cors' })
        result.foreignFetch = 'sent'
      } catch {
        result.foreignFetch = 'blocked'
      }

      // raw HTML sink (Trusted Types)
      try {
        document.body.innerHTML += '<img src=x>'
        result.innerHTML = 'ran'
      } catch {
        result.innerHTML = 'blocked'
      }
      return result
    })

    expect(outcome).toEqual({
      inlineScript: 'blocked',
      foreignFetch: 'blocked',
      innerHTML: 'blocked',
    })
    expect((await violations()).length).toBeGreaterThanOrEqual(3)
  })

  test('eval and Function() are blocked for code that really runs inside the page', async ({
    page,
  }) => {
    // DevTools-protocol evaluation can bypass the eval restriction, so the probe is a real
    // same-origin script (allowed by script-src 'self') whose own eval calls the CSP must stop.
    await page.route('**/', async (route) => {
      const response = await route.fetch()
      const html = (await response.text()).replace(
        '</head>',
        '<script src="/probe.js"></script></head>',
      )
      await route.fulfill({ response, body: html })
    })
    await page.route('**/probe.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `
          const out = {}
          try { out.eval = String(eval('1+1')) } catch (e) { out.eval = 'blocked' }
          try { out.fn = String(new Function('return 1')()) } catch (e) { out.fn = 'blocked' }
          window.__probe = out
        `,
      }),
    )
    await page.goto('/')
    const probe = await page.evaluate(() => (window as unknown as { __probe: unknown }).__probe)
    expect(probe).toEqual({ eval: 'blocked', fn: 'blocked' })
  })

  test('hostile place names from the API are shown as text and run nothing', async ({ page }) => {
    const violations = await recordCspViolations(page)
    await page.route('https://geocoding-api.open-meteo.com/**', (route) =>
      route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: {
          results: [
            {
              id: 1,
              name: '<img src=x onerror="window.__pwned=true"><script>window.__pwned=true</script>',
              latitude: 10,
              longitude: 10,
              country: 'Nowhere',
              country_code: 'XX',
            },
          ],
        },
      }),
    )
    await page.goto('/')
    await page.getByRole('combobox').fill('evil')
    const option = page.getByRole('option')
    await expect(option).toContainText('<img src=x onerror=')
    expect(await page.locator('img').count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned)).toBe(
      undefined,
    )
    expect(await violations()).toEqual([])
  })

  test('tampered localStorage cannot break or script the page', async ({ page }) => {
    const violations = await recordCspViolations(page)
    await page.addInitScript(() => {
      localStorage.setItem('weather-card:units', '"<script>window.__pwned=true</script>"')
      localStorage.setItem(
        'weather-card:recent-places',
        JSON.stringify([
          { id: 1, name: '<img src=x onerror=alert(1)>', latitude: 999, longitude: 0 },
        ]),
      )
    })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: /°C/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('region', { name: 'Recent' })).toHaveCount(0)
    expect(await violations()).toEqual([])
  })

  test('external link opens safely', async ({ page }) => {
    await page.goto('/')
    const link = page.getByRole('link', { name: /Open-Meteo/ })
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(link).toHaveAttribute('href', 'https://open-meteo.com/')
  })
})
