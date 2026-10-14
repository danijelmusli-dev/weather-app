import { expect, test } from '@playwright/test'
import { mockApis, zagreb, zagrebSerbia } from './helpers'

test.describe('place search', () => {
  test('type, pick with the mouse, see the weather', async ({ page }) => {
    const api = await mockApis(page)
    await page.goto('/')

    await page.getByRole('combobox').fill('Zag')
    const option = page.getByRole('option', { name: /Zagreb, City of Zagreb, Croatia/ })
    await expect(option).toBeVisible()
    await option.click()

    await expect(
      page.getByRole('heading', { level: 2, name: /Zagreb, City of Zagreb, Croatia/ }),
    ).toBeVisible()
    await expect(page.getByLabel('Temperature')).toHaveText('13°')
    expect(api.forecast).toHaveLength(1)
    expect(api.forecast[0].searchParams.get('latitude')).toBe('45.8144')
  })

  test('works with the keyboard alone', async ({ page }) => {
    await mockApis(page, { places: [zagreb, zagrebSerbia] })
    await page.goto('/')

    await page.keyboard.press('Tab') // first focusable control is the unit toggle
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    const input = page.getByRole('combobox')
    await expect(input).toBeFocused()

    await input.pressSequentially('Zagreb')
    await expect(page.getByRole('option')).toHaveCount(2)
    await expect(input).toHaveAttribute('aria-expanded', 'true')

    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const second = page.getByRole('option').nth(1)
    await expect(second).toHaveAttribute('aria-selected', 'true')
    await expect(input).toHaveAttribute('aria-activedescendant', (await second.getAttribute('id'))!)

    await page.keyboard.press('Escape')
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(input).toHaveAttribute('aria-expanded', 'false')

    // after Escape the first ArrowDown reopens the list; the next two move to the second option
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: /Central Serbia/ })).toBeVisible()
  })

  test('tells same-named places apart by region and country', async ({ page }) => {
    await mockApis(page, { places: [zagreb, zagrebSerbia] })
    await page.goto('/')
    await page.getByRole('combobox').fill('Zagreb')
    const options = page.getByRole('option')
    await expect(options.nth(0)).toContainText('Zagreb, City of Zagreb, Croatia')
    await expect(options.nth(1)).toContainText('Zagreb, Central Serbia, Serbia')
  })

  test('does not search for a single character, and debounces fast typing into one request', async ({
    page,
  }) => {
    const api = await mockApis(page)
    await page.goto('/')
    const input = page.getByRole('combobox')

    await input.pressSequentially('Z')
    await page.waitForTimeout(500)
    expect(api.geocoding).toHaveLength(0)

    await input.pressSequentially('agreb', { delay: 40 })
    await expect(page.getByRole('option')).toHaveCount(1)
    expect(api.geocoding).toHaveLength(1)
    expect(api.geocoding[0].searchParams.get('name')).toBe('Zagreb')
  })

  test('handles non-Latin text and diacritics', async ({ page }) => {
    const api = await mockApis(page)
    await page.goto('/')
    await page.getByRole('combobox').fill('  北京  São   Paulo ')
    await expect(page.getByRole('option')).toHaveCount(1)
    expect(api.geocoding[0].searchParams.get('name')).toBe('北京 São Paulo')
  })

  test('explains an empty result', async ({ page }) => {
    await mockApis(page, { places: [] })
    await page.goto('/')
    await page.getByRole('combobox').fill('qqqqqq')
    await expect(page.getByText('No places found.')).toBeVisible()
  })

  test('explains a failing search service without technical detail', async ({ page }) => {
    await mockApis(page, { geocodingStatus: 500 })
    await page.goto('/')
    await page.getByRole('combobox').fill('Zagreb')
    await expect(page.getByText('Could not load places. Try again.')).toBeVisible()
    await expect(page.getByText(/500/)).toHaveCount(0)
  })

  test('explains rate limiting', async ({ page }) => {
    await mockApis(page, { geocodingStatus: 429 })
    await page.goto('/')
    await page.getByRole('combobox').fill('Zagreb')
    await expect(page.getByText('Too many searches. Please wait a moment.')).toBeVisible()
  })

  test('does not search again for the label of the place just chosen', async ({ page }) => {
    const api = await mockApis(page)
    await page.goto('/')
    await page.getByRole('combobox').fill('Zagreb')
    await page.getByRole('option').click()
    await page.getByLabel('Temperature').waitFor()
    await page.waitForTimeout(600)
    expect(api.geocoding).toHaveLength(1)
    await page.getByRole('combobox').blur()
    await page.getByRole('combobox').focus()
    await expect(page.getByText('No places found.')).toHaveCount(0)
  })
})
