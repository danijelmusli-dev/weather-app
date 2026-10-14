import { expect, test } from '@playwright/test'
import { mockApis, zagreb } from './helpers'

test.describe('use my location', () => {
  test.describe('permission granted', () => {
    test.use({
      permissions: ['geolocation'],
      geolocation: { latitude: 45.814437, longitude: 15.977981 },
    })

    test('loads weather for rounded coordinates and stores nothing', async ({ page }) => {
      const api = await mockApis(page)
      await page.goto('/')
      await page.getByRole('button', { name: 'Use my current location' }).click()

      await expect(page.getByRole('heading', { level: 2, name: 'Current location' })).toBeVisible()
      await expect(page.getByLabel('Temperature')).toBeVisible()
      expect(api.forecast).toHaveLength(1)
      expect(api.forecast[0].searchParams.get('latitude')).toBe('45.8100')
      expect(api.forecast[0].searchParams.get('longitude')).toBe('15.9800')

      await expect(page.getByRole('region', { name: 'Recent' })).toHaveCount(0)
      expect(await page.evaluate(() => localStorage.length)).toBe(0)
      expect(await page.evaluate(() => JSON.stringify(sessionStorage))).toBe('{}')
    })

    test('clears the search box when a location replaces a searched place', async ({ page }) => {
      await mockApis(page, { places: [zagreb] })
      await page.goto('/')
      await page.getByRole('combobox').fill('Zagreb')
      await page.getByRole('option').click()
      await expect(page.getByRole('combobox')).toHaveValue(/Zagreb/)

      await page.getByRole('button', { name: 'Use my current location' }).click()
      await expect(page.getByRole('heading', { level: 2, name: 'Current location' })).toBeVisible()
      await expect(page.getByRole('combobox')).toHaveValue('')
    })
  })

  test.describe('permission denied', () => {
    test('explains it and keeps search usable', async ({ page, context }) => {
      await context.clearPermissions()
      await mockApis(page)
      await page.goto('/')
      await page.getByRole('button', { name: 'Use my current location' }).click()

      await expect(
        page.getByRole('alert').filter({ hasText: 'Location access was blocked' }),
      ).toBeVisible()
      await expect(page.getByRole('button', { name: 'Use my current location' })).toBeEnabled()

      await page.getByRole('combobox').fill('Zagreb')
      await page.getByRole('option').click()
      await expect(page.getByLabel('Temperature')).toBeVisible()
      // picking a place clears the stale location error
      await expect(page.getByRole('alert').filter({ hasText: 'Location access' })).toHaveCount(0)
    })
  })
})
