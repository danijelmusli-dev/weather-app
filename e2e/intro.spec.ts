import { expect, test } from '@playwright/test'
import { mockApis, recordCspViolations } from './helpers'

test.describe('opening animation', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the sky thins to reveal the title, then the page glides down to the search bar', async ({
    page,
  }) => {
    test.setTimeout(30_000)
    await mockApis(page)
    const violations = await recordCspViolations(page)
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInViewport()
    await expect(page.getByText('Built by Danijel Musli')).toBeVisible()
    await expect(page.locator('.intro-sky[data-active="true"]')).toBeVisible()
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    // The fog leaves, and the page ends up at the search bar by itself.
    await expect(page.locator('.intro-sky[data-active="false"]')).toHaveCount(1, {
      timeout: 20_000,
    })
    await expect(page.getByRole('combobox')).toBeInViewport()
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    expect(await violations()).toEqual([])
  })

  test('any input skips the show', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    await expect(page.locator('.intro-sky[data-active="true"]')).toBeVisible()
    await page.mouse.wheel(0, 200)
    await expect(page.locator('.intro-sky[data-active="false"]')).toHaveCount(1)
  })
})

test('is left out for people who ask for reduced motion', async ({ page }) => {
  await mockApis(page)
  await page.goto('/')
  await expect(page.locator('.intro')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Weather App' })).toHaveCount(1)
  await expect(page.getByRole('combobox')).toBeInViewport()
})

test.describe('page chrome', () => {
  test('footer links to the GitHub profile in a new tab', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    const link = page.getByRole('link', { name: 'Danijel Musli on GitHub' })
    await expect(link).toHaveAttribute('href', 'https://github.com/danijelmusli-dev')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  test('the tab has a weather icon and a title', async ({ page, request }) => {
    await mockApis(page)
    await page.goto('/')
    await expect(page).toHaveTitle('Weather App')
    for (const [selector, type] of [
      ['link[rel="icon"][type="image/svg+xml"]', 'image/svg+xml'],
      ['link[rel="icon"][type="image/png"]', 'image/png'],
      ['link[rel="apple-touch-icon"]', 'image/png'],
    ] as const) {
      const href = await page.locator(selector).getAttribute('href')
      const res = await request.get(new URL(href ?? '', page.url()).toString())
      expect(res.ok(), selector).toBe(true)
      expect(res.headers()['content-type'], selector).toContain(type)
    }
  })
})
