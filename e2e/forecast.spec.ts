import { expect, test, type Page } from '@playwright/test'
import { mockApis } from './helpers'

async function searchZagreb(page: Page) {
  await page.goto('/')
  await page.getByRole('combobox').fill('Zagreb')
  await page.getByRole('option').click()
}

test.describe('forecast', () => {
  test('shows current conditions, 24 hours and 7 days', async ({ page }) => {
    await mockApis(page)
    await searchZagreb(page)

    await expect(page.getByLabel('Temperature')).toHaveText('13°')
    // also appears in a 7-day row, so scope it to the current-conditions section
    await expect(
      page
        .getByRole('region', { name: /Zagreb/ })
        .getByText('Partly cloudy', { exact: true })
        .first(),
    ).toBeVisible()
    await expect(page.getByText('Wed, 14 Oct · 20:15 local time (Europe/Zagreb)')).toBeVisible()
    await expect(page.getByText('H 17° · L 7°')).toBeVisible()
    await expect(page.getByText('Humidity').locator('xpath=following-sibling::dd')).toHaveText(
      '71%',
    )
    await expect(page.getByText('Wind').locator('xpath=following-sibling::dd')).toHaveText(
      '3 km/h N',
    )
    await expect(page.getByText('Sunrise').locator('xpath=following-sibling::dd')).toHaveText(
      '07:11',
    )

    const hours = page.getByRole('region', { name: 'Next 24 hours' }).getByRole('listitem')
    await expect(hours).toHaveCount(24)
    await expect(hours.first()).toHaveAccessibleName(/^Now, /)

    const days = page.getByRole('region', { name: 'Daily forecast' }).getByRole('listitem')
    // desktop shows five tall tiles; days six and seven are for the phone layout
    await expect(days).toHaveCount(5)
    await expect(days.first()).toContainText('Today')
  })

  test('phones get all seven days in one sideways-scrolling row', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockApis(page)
    await searchZagreb(page)
    const days = page.getByRole('region', { name: 'Daily forecast' }).getByRole('listitem')
    await expect(days).toHaveCount(7)
    await expect(days.first()).toContainText('Today')
    await expect(days.nth(5)).toContainText('-3°') // sub-zero low renders correctly
  })

  test('shows an accessible loading state while the forecast is slow', async ({ page }) => {
    await mockApis(page, { forecastDelayMs: 1200 })
    await searchZagreb(page)
    await expect(page.getByRole('status').filter({ hasText: 'Loading weather for' })).toBeAttached()
    await expect(page.getByLabel('Temperature')).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole('status').filter({ hasText: 'Loading weather for' })).toHaveCount(0)
  })

  test('recovers from a server error with "Try again"', async ({ page }) => {
    let fail = true
    await mockApis(page)
    await page.route('https://api.open-meteo.com/**', (route) => {
      if (fail)
        return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' } })
      return route.fallback()
    })
    await searchZagreb(page)
    const alert = page.getByRole('alert').filter({ hasText: 'Could not load the weather' })
    await expect(alert).toBeVisible()
    await expect(alert).not.toContainText('500')

    fail = false
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByLabel('Temperature')).toBeVisible()
  })

  test('shows distinct messages for rate limiting and for a malformed response', async ({
    page,
  }) => {
    await mockApis(page, { forecastStatus: 429 })
    await searchZagreb(page)
    await expect(page.getByRole('alert').filter({ hasText: 'Too many requests' })).toBeVisible()

    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await mockApis(page, { forecastBody: { hello: 'world' } })
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(
      page.getByRole('alert').filter({ hasText: 'Could not load the weather for this place.' }),
    ).toBeVisible()
  })

  test('handles an unreachable forecast service', async ({ page }) => {
    await mockApis(page)
    await page.route('https://api.open-meteo.com/**', (route) => route.abort('connectionrefused'))
    await searchZagreb(page)
    await expect(
      page.getByRole('alert').filter({ hasText: 'Could not reach the weather service' }),
    ).toBeVisible()
  })

  test('shows dashes instead of fake sun times near the poles', async ({ page }) => {
    const polar = await import('./helpers').then((h) => h.forecastBody())
    polar.daily.sunrise = polar.daily.time.map((d) => `${d}T00:00`)
    polar.daily.sunset = polar.daily.sunrise
    await mockApis(page, { forecastBody: polar })
    await searchZagreb(page)
    await expect(page.getByText('Sunrise').locator('xpath=following-sibling::dd')).toHaveText('–')
    await expect(page.getByText('Sunset').locator('xpath=following-sibling::dd')).toHaveText('–')
  })

  test('shows the sky of the selected weather and keeps it while the next place loads', async ({
    page,
  }) => {
    await mockApis(page, {
      places: [
        { id: 1, name: 'Sunny', latitude: 10, longitude: 10, country: 'T', country_code: 'TT' },
        { id: 2, name: 'Snowy', latitude: 20, longitude: 10, country: 'T', country_code: 'TT' },
      ],
      currentByLatitude: (lat) =>
        lat === 10 ? { weather_code: 0, is_day: 1 } : { weather_code: 73, is_day: 0 },
    })
    await page.goto('/')
    await expect(page.locator('main')).toHaveAttribute('data-sky', 'clear.pleasant.day.calm')

    await page.getByRole('combobox').fill('Sun')
    await page.getByRole('option').first().click()
    await expect(page.locator('main')).toHaveAttribute('data-sky', 'clear.pleasant.day.calm')

    await page.getByRole('combobox').fill('Snow')
    await page.getByRole('option').nth(1).click()
    await expect(page.locator('main')).toHaveAttribute('data-sky', 'snow.steady.night.calm')
    await expect(page.locator('canvas.sky-canvas')).toBeVisible()
  })
})
