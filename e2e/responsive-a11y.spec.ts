import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mockApis } from './helpers'

const VIEWPORTS = [
  { name: 'small phone', width: 360, height: 740 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

async function load(page: Page, current: Record<string, number> = {}) {
  await mockApis(page, { current })
  await page.goto('/')
  await page.getByRole('combobox').fill('Zagreb')
  await page.getByRole('option').click()
  await page.getByLabel('Temperature').waitFor()
}

test.describe('responsive layout', () => {
  for (const viewport of VIEWPORTS) {
    test(`no horizontal page scroll and everything reachable at ${viewport.name} (${viewport.width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await load(page)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('combobox')).toBeVisible()
      await expect(page.getByRole('button', { name: /°F/ })).toBeVisible()
      await expect(page.getByRole('link', { name: /Open-Meteo/ })).toBeVisible()

      // the large temperature never overflows its column
      const temp = await page.getByLabel('Temperature').boundingBox()
      expect(temp!.x + temp!.width).toBeLessThanOrEqual(viewport.width)
    })
  }

  test('the 24-hour strip scrolls sideways inside the card, not the page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await load(page)
    const strip = page.getByRole('region', { name: 'Next 24 hours' }).locator('div.overflow-x-auto')
    const scrollable = await strip.evaluate((el) => el.scrollWidth > el.clientWidth)
    expect(scrollable).toBe(true)
  })

  test('long place names wrap instead of breaking the layout', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await mockApis(page, {
      places: [
        {
          id: 9,
          name: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch',
          latitude: 53.2,
          longitude: -4.2,
          country: 'United Kingdom',
          country_code: 'GB',
          admin1: 'Wales',
        },
      ],
    })
    await page.goto('/')
    await page.getByRole('combobox').fill('Llanfair')
    await page.getByRole('option').click()
    await page.getByLabel('Temperature').waitFor()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})

test.describe('accessibility (axe, real browser)', () => {
  const scan = (page: Page) =>
    new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze()

  test('empty state has no violations', async ({ page }) => {
    await page.goto('/')
    expect((await scan(page)).violations).toEqual([])
  })

  test('search results open has no violations', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    await page.getByRole('combobox').fill('Zag')
    await page.getByRole('option').waitFor()
    expect((await scan(page)).violations).toEqual([])
  })

  for (const [name, current] of [
    ['clear day', { weather_code: 0, is_day: 1 }],
    ['rain at night', { weather_code: 63, is_day: 0 }],
    ['snow by day (lightest sky)', { weather_code: 73, is_day: 1 }],
    ['fog by day (lowest-contrast sky)', { weather_code: 45, is_day: 1 }],
    [
      'vibrant green: sunny and dry',
      { weather_code: 0, is_day: 1, temperature_2m: 25, relative_humidity_2m: 25 },
    ],
    ['amber: heat', { weather_code: 0, is_day: 1, temperature_2m: 35, relative_humidity_2m: 30 }],
    ['icy: frost', { weather_code: 0, is_day: 1, temperature_2m: -4 }],
    ['dimmed grey: windy overcast', { weather_code: 3, is_day: 1, wind_speed_10m: 50 }],
    ['thunderstorm at night', { weather_code: 95, is_day: 0 }],
    ['clear night with a moon', { weather_code: 0, is_day: 0 }],
  ] as const) {
    test(`loaded forecast, ${name}, has no violations`, async ({ page }) => {
      await load(page, current)
      await page.waitForTimeout(1800) // sky cross-fade settled so contrast is measured on the final colours
      expect((await scan(page)).violations).toEqual([])
    })
  }

  test('error state has no violations', async ({ page }) => {
    await mockApis(page, { forecastStatus: 500 })
    await page.goto('/')
    await page.getByRole('combobox').fill('Zagreb')
    await page.getByRole('option').click()
    await page.getByRole('alert').filter({ hasText: 'Could not load the weather' }).waitFor()
    expect((await scan(page)).violations).toEqual([])
  })

  test('every interactive control shows a visible focus ring', async ({ page }) => {
    await load(page)
    const controls = page.locator(
      'button:visible, a:visible, input:visible, [tabindex="0"]:visible',
    )
    const count = await controls.count()
    expect(count).toBeGreaterThan(5)
    for (let i = 0; i < count; i++) {
      const control = controls.nth(i)
      await control.focus()
      const ringed = await control.evaluate((el) => {
        const visible = (node: Element) => {
          const s = getComputedStyle(node)
          return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2
        }
        // The search field rings its whole bar (:focus-within) instead of itself.
        for (let node: Element | null = el; node; node = node.parentElement)
          if (visible(node)) return true
        return false
      })
      expect(ringed, await control.evaluate((el) => el.outerHTML.slice(0, 90))).toBe(true)
    }
  })

  test('respects prefers-reduced-motion: nothing animates and the sky is a still picture', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await load(page, { weather_code: 63, is_day: 0 })
    const animated = await page.evaluate(
      () =>
        [...document.querySelectorAll('*')].filter(
          (el) => getComputedStyle(el).animationName !== 'none',
        ).length,
    )
    expect(animated).toBe(0)

    const first = await canvasFingerprint(page)
    expect(first.painted).toBeGreaterThan(50) // the rain is there, just resting
    await page.waitForTimeout(700)
    expect((await canvasFingerprint(page)).hash).toBe(first.hash)
    await context.close()
  })

  test('animates the weather when motion is allowed', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'no-preference' })
    const page = await context.newPage()
    await load(page, { weather_code: 63, is_day: 0 })
    await page.waitForTimeout(1500) // entrance finished
    const first = await canvasFingerprint(page)
    expect(first.painted).toBeGreaterThan(50)
    await page.waitForTimeout(500)
    expect((await canvasFingerprint(page)).hash).not.toBe(first.hash)
    await context.close()
  })

  test('every weather paints its own particles', async ({ browser }) => {
    const weathers: [string, Record<string, number>][] = [
      [
        'pleasant day',
        {
          weather_code: 0,
          is_day: 1,
          temperature_2m: 22,
          relative_humidity_2m: 55,
          cloud_cover: 45,
        },
      ],
      [
        'dry day, cloudless',
        {
          weather_code: 0,
          is_day: 1,
          temperature_2m: 25,
          relative_humidity_2m: 25,
          cloud_cover: 0,
        },
      ],
      ['clear night', { weather_code: 0, is_day: 0 }],
      ['fog', { weather_code: 45, is_day: 1 }],
      ['drizzle', { weather_code: 53, is_day: 1 }],
      ['rain', { weather_code: 63, is_day: 1 }],
      ['snow', { weather_code: 73, is_day: 1, temperature_2m: -3 }],
      ['hail storm', { weather_code: 96, is_day: 1 }],
      ['gale', { weather_code: 3, is_day: 1, wind_speed_10m: 70 }],
    ]
    const hashes = new Map<string, string>()
    for (const [name, current] of weathers) {
      const context = await browser.newContext({ reducedMotion: 'reduce' })
      const page = await context.newPage()
      await load(page, current)
      const { painted, hash } = await canvasFingerprint(page)
      // A cloudless sunny day is deliberately empty: just sky and sun.
      if (name.includes('cloudless')) expect(painted, name).toBe(0)
      else expect(painted, name).toBeGreaterThan(20)
      hashes.set(name, String(hash))
      await context.close()
    }
    expect(new Set(hashes.values()).size).toBe(weathers.length) // all visibly different
  })
})

/** What the particle canvas currently shows: how many pixels are painted, and a hash of them. */
async function canvasFingerprint(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.sky-canvas')!
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    let painted = 0
    let hash = 0
    for (let i = 3; i < data.length; i += 28) {
      if (data[i] > 0) painted++
      hash = (hash * 31 + data[i]) | 0
    }
    return { painted, hash }
  })
}
