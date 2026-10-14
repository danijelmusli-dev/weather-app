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
    const controls = page.locator('button:visible, a:visible, input:visible')
    const count = await controls.count()
    expect(count).toBeGreaterThan(4)
    for (let i = 0; i < count; i++) {
      const control = controls.nth(i)
      await control.focus()
      const outline = await control.evaluate((el) => {
        const s = getComputedStyle(el)
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }
      })
      expect(outline.style, await control.evaluate((el) => el.outerHTML.slice(0, 80))).not.toBe(
        'none',
      )
      expect(outline.width).toBeGreaterThanOrEqual(2)
    }
  })

  test('respects prefers-reduced-motion: nothing in the sky animates', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await load(page, { weather_code: 63, is_day: 0 })
    const animated = await page.evaluate(
      () =>
        [...document.querySelectorAll('.sky-layers *, .rise')].filter(
          (el) => getComputedStyle(el).animationName !== 'none',
        ).length,
    )
    expect(animated).toBe(0)
    // the rain is still there, just resting
    expect(await page.locator('.sky-drop').count()).toBeGreaterThan(0)
    await context.close()
  })

  test('animates the sky when motion is allowed', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'no-preference' })
    const page = await context.newPage()
    await load(page, { weather_code: 63, is_day: 0 })
    const name = await page
      .locator('.sky-drop')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName)
    expect(name).toBe('drop')
    await context.close()
  })
})
