import { test, expect } from '@playwright/test'

const uid = () => `e2e-${Date.now()}`

test.describe('Habitudes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/habits')
    await page.waitForLoadState('networkidle')
  })

  test('dark mode forced — html has dark class', async ({ page }) => {
    const hasDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    )
    expect(hasDark).toBe(true)
  })

  test('no theme toggle button visible', async ({ page }) => {
    await expect(page.getByRole('button', { name: /th.me|dark|light|mode/i })).not.toBeVisible()
  })

  test('no notes nav link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /notes/i })).not.toBeVisible()
  })

  test('create a habit', async ({ page }) => {
    const name = uid()
    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()
  })

  test('mark habit as done today', async ({ page }) => {
    const name = uid()
    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()

    const card = page.locator('li').filter({ hasText: name })
    await card.getByRole('button', { name: 'Marquer fait' }).click()
    await expect(card.getByRole('button', { name: 'Marquer non fait' })).toBeVisible()
  })

  test('create habit with tag via Enter — tag stored and filter works', async ({ page }) => {
    const name = uid()
    const tag = `habittag${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByPlaceholder('Ajouter un tag…').fill(tag)
    await page.getByPlaceholder('Ajouter un tag…').press('Enter')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()

    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(name)).toBeVisible()
    await expect(page.getByText(new RegExp(tag)).first()).toBeVisible()
  })

  test('create habit with tag via blur (no Enter) — tag saved', async ({ page }) => {
    const name = uid()
    const tag = `blurtag${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    // Type tag but do NOT press Enter — blur fires when Save is clicked
    await page.getByPlaceholder('Ajouter un tag…').fill(tag)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()

    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(name)).toBeVisible()
    await expect(page.getByText(new RegExp(tag)).first()).toBeVisible()
  })

  test('no Leaf icon in habit icon presets', async ({ page }) => {
    await page.getByRole('button', { name: 'Ajouter' }).click()
    await expect(page.getByRole('button', { name: 'Leaf' })).not.toBeVisible()
    await expect(page.getByRole('option', { name: 'Leaf' })).not.toBeVisible()
  })

  test('delete dialog is centered (fixed backdrop, not native dialog)', async ({ page }) => {
    const name = uid()
    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()

    // Open edit form via pencil button (first btn in gap-1 actions container)
    const card = page.locator('li').filter({ hasText: name })
    await card.locator('.flex.items-center.gap-1').locator('button').first().click()

    // Click "Supprimer cette habitude" inside the form
    await page.getByText('Supprimer cette habitude').click()

    // Must use fixed backdrop, not native <dialog>
    await expect(page.locator('dialog[open]')).not.toBeVisible()
    const backdrop = page.locator('.fixed.inset-0').filter({ hasText: 'Supprimer cette habitude ?' })
    await expect(backdrop).toBeVisible()

    // Cancel it (scope to backdrop — edit form also has Annuler)
    await backdrop.getByRole('button', { name: 'Annuler' }).click()
    await expect(backdrop).not.toBeVisible()
  })

  test('stats line — 365j visible on habit card', async ({ page }) => {
    const name = uid()
    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(name)).toBeVisible()

    const card = page.locator('li').filter({ hasText: name })
    // Stats are in a flex row; all 3 percentages should be visible
    await expect(card.getByText(/7j:/)).toBeVisible()
    await expect(card.getByText(/30j:/)).toBeVisible()
    await expect(card.getByText(/365j:/)).toBeVisible()

    // Verify 365j is in the same DOM row as 7j (same parent div)
    const statsDiv = card.locator('div').filter({ has: page.getByText(/365j:/) }).first()
    await expect(statsDiv.getByText(/7j:/)).toBeVisible()
  })

  test('mobile — no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/habits')
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('button', { name: 'Ajouter' })).toBeVisible()
    const overflow = await page.evaluate(() => document.body.scrollWidth > document.body.clientWidth)
    expect(overflow).toBe(false)
  })
})
