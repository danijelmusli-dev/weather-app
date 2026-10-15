import { expect, test, type Page } from '@playwright/test'
import { mockApis, placeNamed } from './helpers'

async function search(page: Page, text: string, optionIndex = 0) {
  const input = page.getByRole('combobox')
  await input.fill(text)
  await page.getByRole('option').nth(optionIndex).click()
  await page.getByLabel('Temperature').waitFor()
}

test.describe('units', () => {
  test('converts every value without a new request and survives a reload', async ({ page }) => {
    const api = await mockApis(page)
    await page.goto('/')
    await search(page, 'Zagreb')
    await expect(page.getByLabel('Temperature')).toHaveText('13°')

    await page.getByRole('button', { name: /°F/ }).click()
    await expect(page.getByLabel('Temperature')).toHaveText('56°')
    await expect(page.getByText('H 63° · L 45°')).toBeVisible()
    expect(api.forecast).toHaveLength(1)

    await page.reload()
    await expect(page.getByRole('button', { name: /°F/ })).toHaveAttribute('aria-pressed', 'true')
    await search(page, 'Zagreb')
    await expect(page.getByLabel('Temperature')).toHaveText('56°')

    await page.getByRole('button', { name: /°C/ }).click()
    await expect(page.getByLabel('Temperature')).toHaveText('13°')
  })

  test('ignores a tampered stored unit', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('weather-card:units', '"kelvin"'))
    await page.goto('/')
    await expect(page.getByRole('button', { name: /°C/ })).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('recent searches', () => {
  const places = [1, 2, 3, 4, 5, 6, 7].map((id) => placeNamed(id, `Town${id}`))

  test('records picks newest-first, persists, opens the full list, re-selects and clears', async ({
    page,
  }) => {
    await mockApis(page, { places })
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'Recent' })).toHaveCount(0)

    for (let i = 0; i < 7; i++) await search(page, 'Town', i)

    const recent = page.getByRole('region', { name: 'Recent' })
    const tab = recent.getByRole('button', { name: /^Recent/ })
    const pills = recent
      .getByRole('listitem')
      .getByRole('button')
      .filter({ hasNotText: /^(Clear|Recent)/ })
    await expect(pills).toHaveCount(3) // the newest three stay one tap away
    await expect(pills.first()).toContainText('Town7')
    await expect(pills.last()).toContainText('Town5')

    // The tab opens the whole history, newest first.
    await expect(tab).toHaveAttribute('aria-expanded', 'false')
    await tab.click()
    const all = page.getByLabel('All recent searches')
    await expect(all).toBeVisible()
    await expect(all.getByRole('button')).toHaveCount(7)
    await expect(all.getByRole('button').first()).toContainText('Town7')
    await expect(all.getByRole('button').last()).toContainText('Town1')
    await page.keyboard.press('Escape')
    await expect(all).toBeHidden()

    await page.reload()
    await page
      .getByRole('region', { name: 'Recent' })
      .getByRole('button', { name: /^Recent/ })
      .click()
    await expect(page.getByLabel('All recent searches').getByRole('button')).toHaveCount(7)

    // An older place chosen from the tab loads and moves to the front.
    await page.getByLabel('All recent searches').getByRole('button', { name: /Town2/ }).click()
    await expect(page.getByRole('heading', { level: 2, name: /Town2/ })).toBeVisible()
    await expect(page.getByRole('combobox')).toHaveValue(/Town2/)
    await expect(page.getByLabel('All recent searches')).toBeHidden()
    await expect(
      page
        .getByRole('region', { name: 'Recent' })
        .getByRole('listitem')
        .getByRole('button')
        .filter({ hasNotText: /^(Clear|Recent)/ })
        .first(),
    ).toContainText('Town2')

    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(page.getByRole('region', { name: 'Recent' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('weather-card:recent-places'))).toBe('[]')
  })

  test('picking the same place twice keeps a single entry', async ({ page }) => {
    await mockApis(page, { places })
    await page.goto('/')
    await search(page, 'Town', 0)
    await search(page, 'Town', 0)
    await expect(
      page
        .getByRole('region', { name: 'Recent' })
        .getByRole('button')
        .filter({ hasNotText: /^(Clear|Recent)/ }),
    ).toHaveCount(1)
  })

  test('discards tampered stored places instead of rendering them', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'weather-card:recent-places',
        JSON.stringify([{ id: 1, name: 'Evil', latitude: 9999, longitude: 0 }]),
      ),
    )
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'Recent' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('weather-card:recent-places'))).toBeNull()
  })

  test('keeps working when localStorage is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError')
        },
      })
    })
    await mockApis(page, { places })
    await page.goto('/')
    await search(page, 'Town', 0)
    await expect(
      page
        .getByRole('region', { name: 'Recent' })
        .getByRole('button')
        .filter({ hasNotText: /^(Clear|Recent)/ }),
    ).toHaveCount(1)
    await page.getByRole('button', { name: /°F/ }).click()
    await expect(page.getByLabel('Temperature')).not.toHaveText('13°')
  })
})
