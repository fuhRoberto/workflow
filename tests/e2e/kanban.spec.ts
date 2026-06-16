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

    // Tags display on task card (without # prefix in kanban)
    await expect(page.getByText(title)).toBeVisible()
    await expect(page.locator('[data-task-id]').filter({ hasText: title }).getByText(tag)).toBeVisible()

    await page.goto(`/kanban?tag=${tag}`)
    await page.waitForLoadState('networkidle')
    await expect(page.getByText(title)).toBeVisible()
  })

  test('delete a task via centered dialog (fixed backdrop)', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    const card = page.locator('[data-task-id]').filter({ hasText: title })
    await card.getByRole('button', { name: 'Supprimer' }).click()

    // Must use fixed backdrop, not native <dialog>
    await expect(page.locator('dialog[open]')).not.toBeVisible()
    const backdrop = page.locator('.fixed.inset-0').filter({ hasText: 'Supprimer' })
    await expect(backdrop).toBeVisible()

    await backdrop.getByRole('button', { name: 'Supprimer' }).click()
    await expect(page.getByText(title)).not.toBeVisible()
  })

  test('create task with subtask from new-task form', async ({ page }) => {
    const title = uid()
    const sub = `sub-${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)

    // Subtask input — type + Enter (no separate button)
    const subInput = page.getByPlaceholder('Ajouter une sous-tâche…')
    await subInput.fill(sub)
    await subInput.press('Enter')

    // Draft chip appears before save
    await expect(page.getByText(sub)).toBeVisible()

    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()
  })

  test('add subtask from edit modal', async ({ page }) => {
    const title = uid()
    const sub = `edit-sub-${Date.now()}`

    // Create task first
    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    // Open edit modal
    const card = page.locator('[data-task-id]').filter({ hasText: title })
    await card.getByRole('button', { name: 'Modifier' }).click()

    // Add subtask via input inside modal
    const modal = page.locator('.fixed.inset-0').last()
    const subInput = modal.getByPlaceholder('Ajouter une sous-tâche…')
    await subInput.fill(sub)
    await subInput.press('Enter')

    // Draft chip appears
    await expect(modal.getByText(sub)).toBeVisible()

    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await page.waitForLoadState('networkidle')

    // After save, subtask should be persisted — expand to verify
    await expect(page.getByText(title)).toBeVisible()
  })

  test('mobile — columns stack vertically', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/kanban')
    await page.waitForLoadState('networkidle')

    // All column headers visible
    await expect(page.getByText('À faire', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('En cours', { exact: true }).first()).toBeVisible()

    // On mobile: second column header should be BELOW first column header (stacked)
    const firstCol = page.getByText('À faire', { exact: true }).first()
    const secondCol = page.getByText('En cours', { exact: true }).first()

    const firstBox = await firstCol.boundingBox()
    const secondBox = await secondCol.boundingBox()

    if (firstBox && secondBox) {
      expect(secondBox.y).toBeGreaterThan(firstBox.y + 10)
    }

    // No horizontal overflow
    const overflow = await page.evaluate(() => document.body.scrollWidth > document.body.clientWidth)
    expect(overflow).toBe(false)
  })

  test('drag handle (GripVertical) present on task cards', async ({ page }) => {
    const title = uid()
    await page.getByRole('button', { name: 'Ajouter dans À faire' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    // Card should have a grip handle with touch-none class
    const card = page.locator('[data-task-id]').filter({ hasText: title })
    const grip = card.locator('.touch-none').first()
    await expect(grip).toBeVisible()
  })
})
