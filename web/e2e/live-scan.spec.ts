import { expect, test } from '@playwright/test'

test('pinned scans navigate both detected requests and clear findings on replacement', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900})
  await page.goto('/')
  await page.getByRole('button', {name:'Open broken Widget fixture'}).click()
  await page.getByRole('button',{name:'Scan fixture',exact:true}).first().click()
  for (const [rule, line, evidence] of [['DD001',6,'/paths'], ['DD002',12,'/paths/~1v1~1widgets~1{widget_id} · GET']] as const) {
    await page.getByRole('button',{name:/Diagnostics/}).click()
    await page.locator('.finding-list button').filter({hasText:rule}).click()
    await expect(page.locator('.annotated.selected .code-heading')).toContainText('Line '+line)
    await expect(page.locator('.inspector')).toContainText(evidence)
    await expect(page.locator('.inspector')).toContainText('Line '+line)
    await expect(page.getByText('Fence mapping differs.',{exact:false})).toHaveCount(0)
    await page.getByRole('button',{name:'Source',exact:true}).click()
    await expect(page.locator('.source-view button[aria-pressed=true]')).toHaveText('Inspect '+rule)
    await page.getByRole('button',{name:'Rendered',exact:true}).click()
  }
  await expect(page.getByRole('button',{name:'2 Reproduce'})).toBeDisabled()
  await page.getByRole('button',{name:'Switch demo'}).click()
  page.once('dialog', dialog=>dialog.accept())
  await page.getByRole('button',{name:'Open clean Widget fixture'}).click()
  await page.getByRole('button',{name:'Scan fixture',exact:true}).first().click()
  await expect(page.locator('.inspector')).toContainText('No contract drift found.')
  await expect(page.locator('.annotation')).toHaveCount(0)
})
