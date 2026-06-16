import { test, expect } from '@playwright/test'

const uid = () => `e2e-${Date.now()}`

test.describe('Kanban', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/kanban')
    await page.waitForLoadState('networkidle')
  })

  test('create a task in todo column', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(title)).toBeVisible()
  })

  test('create task with tag and filter by tag', async ({ page }) => {
    const title = uid()
    const tag = `e2etag${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByPlaceholder('Ajouter un tag…').fill(tag)
    await page.getByPlaceholder('Ajouter un tag…').press('Enter')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(title)).toBeVisible()
    await expect(page.getByText(tag).first()).toBeVisible()

    await page.goto(`/kanban?tag=${tag}`)
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(title)).toBeVisible()
  })

  test('delete a task via delete dialog', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    const card = page.locator('[data-task-id]').filter({ hasText: title })
    await card.getByRole('button', { name: 'Supprimer' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()

    await expect(page.getByText(title)).not.toBeVisible()
  })
})
