import { expect, test, type Page } from '@playwright/test'
import { mockApis } from './helpers'

async function load(page: Page, current: Record<string, number> = {}) {
  await mockApis(page, { current })
  await page.goto('/')
  await page.getByRole('combobox').fill('Zag')
  await page.getByRole('option').click()
  await page.getByLabel('Temperature').waitFor()
}

test.describe('interactive controls feel alive', () => {
  // Pin motion on: the machine running the tests may itself ask for reduced motion.
  test.use({ reducedMotion: 'no-preference' })

  test('the unit toggle pill slides between the two segments', async ({ page }) => {
    await load(page)
    const group = page.getByRole('group', { name: 'Units' })
    const thumb = group.locator('span[aria-hidden]').first()
    const before = await thumb.boundingBox()

    await page.getByRole('button', { name: /°F/ }).click()
    await expect(group).toHaveAttribute('data-units', 'imperial')
    await page.waitForTimeout(800) // the spring settles
    const after = await thumb.boundingBox()
    expect(after!.x).toBeGreaterThan(before!.x + before!.width * 0.8)

    await page.getByRole('button', { name: /°C/ }).click()
    await page.waitForTimeout(800)
    expect((await thumb.boundingBox())!.x).toBeCloseTo(before!.x, 0)
  })

  test('a press ripples from the point you pressed, then cleans itself up', async ({ page }) => {
    await load(page)
    const button = page.getByRole('button', { name: /°F/ })
    const box = (await button.boundingBox())!
    await page.mouse.move(box.x + 6, box.y + 6)
    await page.mouse.down()
    const ripple = button.locator('.fx-ripple')
    await expect(ripple).toHaveCount(1)
    const origin = await ripple.evaluate((el) => ({
      x: parseFloat(getComputedStyle(el).left),
      y: parseFloat(getComputedStyle(el).top),
    }))
    expect(Math.abs(origin.x - 6)).toBeLessThan(2.5) // the hovered button is scaled a little
    expect(Math.abs(origin.y - 6)).toBeLessThan(2.5)
    await page.mouse.up()
    await expect(button.locator('.fx-ripple')).toHaveCount(0, { timeout: 3000 })
  })

  test('controls lift toward you on hover and squash on press', async ({ page }) => {
    await load(page)
    const clear = page.getByRole('button', { name: 'Clear' })
    const rest = await clear.evaluate((el) => getComputedStyle(el).transform)
    await clear.hover()
    await page.waitForTimeout(800)
    const hovered = await clear.evaluate((el) => getComputedStyle(el).transform)
    expect(hovered).not.toBe(rest)

    await page.mouse.down()
    await page.waitForTimeout(300)
    const pressed = await clear.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
    expect(pressed).toBeLessThan(1) // scaled down
    await page.mouse.up()
  })

  test('tiles lean toward the pointer and level out when it leaves', async ({ page }) => {
    await load(page)
    const tile = page
      .locator('section', { has: page.getByRole('heading', { level: 2, name: /Zagreb/ }) })
      .first()
    const box = (await tile.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.15) // inside the rounded corner
    await page.waitForTimeout(300)
    expect(
      parseFloat(await tile.evaluate((el) => el.style.getPropertyValue('--ty'))),
    ).toBeGreaterThan(2)
    await expect(tile).toHaveAttribute('data-active', '')

    await page.mouse.move(2, 2)
    await expect(tile).not.toHaveAttribute('data-active', '')
    expect(await tile.evaluate((el) => el.style.getPropertyValue('--ty'))).toBe('')
  })

  test('the temperature rolls into place when the unit changes', async ({ page }) => {
    await load(page)
    await page.getByRole('button', { name: /°F/ }).click()
    const name = await page
      .getByLabel('Temperature')
      .evaluate((el) => getComputedStyle(el).animationName)
    expect(name).toBe('roll')
    await expect(page.getByLabel('Temperature')).toHaveText('56°') // the text is the final value at once
  })

  test('the locate button pulses a ring while it works', async ({ browser }) => {
    const context = await browser.newContext({
      permissions: ['geolocation'],
      geolocation: { latitude: 45.8, longitude: 16 },
    })
    const page = await context.newPage()
    await mockApis(page, { forecastDelayMs: 0 })
    await page.addInitScript(() => {
      const real = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
      navigator.geolocation.getCurrentPosition = (ok, err, opts) =>
        setTimeout(() => real(ok, err, opts), 900)
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Use my current location' }).click()
    const busy = page.getByRole('button', { name: 'Finding your location…' })
    await expect(busy).toHaveClass(/pulse-ring/)
    await expect(busy).toBeDisabled()
    await expect(page.getByRole('heading', { level: 2, name: 'Current location' })).toBeVisible()
    await context.close()
  })

  test('search results spring in one after another', async ({ page }) => {
    await mockApis(page, {
      places: [1, 2, 3].map((id) => ({
        id,
        name: `Town${id}`,
        latitude: id,
        longitude: id,
        country: 'T',
        country_code: 'TT',
      })),
    })
    await page.goto('/')
    await page.getByRole('combobox').fill('Town')
    const options = page.getByRole('option')
    await expect(options).toHaveCount(3)
    const delays = await options.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).animationDelay),
    )
    expect(delays[0]).not.toBe(delays[2])
    expect(parseFloat(delays[2])).toBeGreaterThan(parseFloat(delays[0]))
  })

  test('reduced motion: no ripple, no tilt, no lift', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await load(page)
    const button = page.getByRole('button', { name: /°F/ })
    await button.click()
    await expect(button.locator('.fx-ripple')).toHaveCount(0)

    const tile = page
      .locator('section', { has: page.getByRole('heading', { level: 2, name: /Zagreb/ }) })
      .first()
    const box = (await tile.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.15) // inside the rounded corner
    await page.waitForTimeout(300)
    await expect(tile).not.toHaveAttribute('data-active', '')
    expect(await tile.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    await context.close()
  })
})
