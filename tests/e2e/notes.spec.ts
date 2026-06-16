import { test, expect } from '@playwright/test'

const uid = () => `e2e-${Date.now()}`

test.describe('Notes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/notes')
    await page.waitForLoadState('networkidle')
  })

  test('create and display a note', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByPlaceholder('Contenu').fill('Body e2e test')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(title)).toBeVisible()
  })

  test('search filters notes', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    await page.getByPlaceholder('Rechercher…').fill(title)
    await expect(page.getByText(title)).toBeVisible()

    await page.getByPlaceholder('Rechercher…').fill('__aucun_resultat__')
    await expect(page.getByText('Aucune note trouvée.')).toBeVisible()
  })

  test('add tag and note appears with tag badge', async ({ page }) => {
    const title = uid()
    const tag = `tag${Date.now()}`

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByPlaceholder('Ajouter un tag…').fill(tag)
    await page.getByPlaceholder('Ajouter un tag…').press('Enter')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(title)).toBeVisible()
    await expect(page.getByText(tag)).toBeVisible()
  })

  test('edit a note', async ({ page }) => {
    const title = uid()
    const updated = `${title}-updated`

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    await page.getByText(title).click()
    await page.getByPlaceholder('Titre').clear()
    await page.getByPlaceholder('Titre').fill(updated)
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(page.getByText(updated)).toBeVisible()
    await expect(page.getByText(title)).not.toBeVisible()
  })

  test('delete a note', async ({ page }) => {
    const title = uid()

    await page.getByRole('button', { name: 'Ajouter' }).click()
    await page.getByPlaceholder('Titre').fill(title)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByText(title)).toBeVisible()

    await page.getByText(title).click()
    await page.getByRole('button', { name: /Supprimer cette note/ }).click()
    await page.getByRole('button', { name: 'Supprimer' }).click()

    await expect(page.getByText(title)).not.toBeVisible()
  })
})
