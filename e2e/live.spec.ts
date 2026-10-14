import { expect, test } from '@playwright/test'

// One smoke test against the real Open-Meteo API, to catch drift in their responses that mocks
// cannot. It has its own config so a network blip never fails a normal run: npm run test:e2e:live

test('real API: search a place and render its forecast', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await page.goto('/')
  await page.getByRole('combobox').fill('Zagreb')
  await page.getByRole('option').first().click()

  await expect(page.getByLabel('Temperature')).toHaveText(/^-?\d+°$/, { timeout: 20_000 })
  await expect(
    page.getByRole('region', { name: 'Next 24 hours' }).getByRole('listitem'),
  ).toHaveCount(24)
  await expect(
    page.getByRole('region', { name: '7-day forecast' }).getByRole('listitem'),
  ).toHaveCount(7)
  await expect(page.getByText(/local time \(Europe\/Zagreb\)/)).toBeVisible()
  expect(errors).toEqual([])
})
