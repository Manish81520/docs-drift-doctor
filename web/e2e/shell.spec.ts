import { expect, test } from '@playwright/test'

test('real proxy reaches live backend and refresh returns a new response', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Service status' }).click()
  await expect(page.locator('.connection-status')).toHaveText('Backend connected')
  await page.getByText('Connection details', { exact: true }).click()
  const before = await page.locator('.request-id').textContent()
  await page.getByRole('button', { name: 'Check again' }).click()
  await expect(page.locator('.connection-status')).toHaveText('Backend connected')
  await expect(page.locator('.request-id')).not.toHaveText(before ?? '')
})

test('disconnection and HTTP failure are visible; retry recovers', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort('connectionrefused'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Service status' }).click()
  await expect(page.locator('.connection-status')).toHaveText('Backend disconnected')
  await page.unroute('**/api/v1/health')
  await page.route('**/api/v1/health', (route) => route.fulfill({ status: 503, body: 'Unavailable' }))
  await page.getByRole('button', { name: 'Retry connection' }).click()
  await expect(page.locator('.connection-status')).toHaveText('Connection error')
  await page.unroute('**/api/v1/health')
  await page.getByRole('button', { name: 'Retry connection' }).click()
  await expect(page.locator('.connection-status')).toHaveText('Backend connected')
})

test('keyboard and narrow layouts remain usable', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Open demo workspace' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to workspace' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expect(page.getByRole('button', { name: 'Open demo workspace' })).toBeVisible()
    if (width === 1440 || width === 390) {
      await page.screenshot({ path: testInfo.outputPath(`shell-${width}.png`), fullPage: true })
    }
  }
})
