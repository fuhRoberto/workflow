import { test, expect } from '@playwright/test'

const uid = () => `e2e-${Date.now()}`

test.describe('Habitudes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/habits')
    await page.waitForLoadState('networkidle')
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

  test('create habit with tag', async ({ page }) => {
    const name = uid()
    const tag = `habit-tag-${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder("Nom de l'habitude").fill(name)
    await page.getByPlaceholder('Ajouter un tag…').fill(tag)
    await page.getByPlaceholder('Ajouter un tag…').press('Enter')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(name)).toBeVisible()
    await expect(page.getByText(tag)).toBeVisible()
  })
})
