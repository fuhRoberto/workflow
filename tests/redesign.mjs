// Run with Vite running: node tests/redesign.mjs
import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
const today = new Date().toISOString().slice(0, 10)
let habits = ['Lire quelques pages', 'Prendre l’air', 'Bouger chaque jour', 'Un moment pour soi'].map((name, i) => ({
  id: `habit-${i}`, name, frequency: 'daily', target_count: 1, icon: ['BookOpen', 'Sun', 'Activity', 'Coffee'][i],
  tags: [], position: i * 1000, category_id: 'personal', logs: i === 0 ? [{ date: today, count: 1 }] : [],
}))
let tasks = ['Préparer la prochaine escapade', 'Organiser la semaine', 'Finaliser la présentation', 'Réserver le week-end'].map((title, i) => ({
  id: `task-${i}`, title, description: 'Prendre le temps de bien faire.', priority: ['low', 'medium', 'high', 'low'][i],
  column_id: ['idea', 'todo', 'in_progress', 'done'][i], position: 1000, tags: ['personnel'], subtasks: [],
}))
await page.route('**/api/**', async route => {
  const request = route.request()
  const path = new URL(request.url()).pathname
  const body = request.postDataJSON()
  let result = {}
  if (path === '/api/habit-categories') result = [{ id: 'personal', name: 'Personnel', color: '#0071e3', position: 0 }]
  else if (path === '/api/habits') {
    if (request.method() === 'POST') {
      const habit = { ...body, id: 'new-habit', logs: [] }
      habits.push(habit)
      result = { habit }
    } else result = { habits }
  } else if (path === '/api/tasks') {
    if (request.method() === 'POST') {
      const task = { ...body, id: 'new-task', subtasks: [] }
      tasks.push(task)
      result = { task }
    } else result = { tasks }
  } else if (path.endsWith('/time-stats')) result = { stats: { todo: 3600000 } }
  await route.fulfill({ json: result })
})

try {
  await mkdir('test-results/redesign', { recursive: true })
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [path, title] of [['habits', 'Habitudes'], ['kanban', 'Tâches']]) {
      await page.goto(`http://127.0.0.1:5173/#/${path}`)
      await page.getByRole('heading', { name: title, exact: true }).waitFor()
      assert.equal(await page.locator('h1').getAttribute('class'), 'sr-only')
      assert.equal(await page.locator('.brand, .page-description, .page-eyebrow').count(), 0)
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${path}: overflow at ${width}`)
      const nav = page.getByRole('navigation')
      assert.equal(await nav.getByRole('link', { name: title }).getAttribute('aria-current'), 'page')
      const action = await page.locator('.page-actions > .primary-action').boundingBox()
      const inline = await page.locator(path === 'habits' ? '.habit-summary' : '.header-priorities').boundingBox()
      assert.ok(Math.abs(action.y + action.height / 2 - inline.y - inline.height / 2) < 1, 'header controls share a center line')
      const controls = await page.locator('.page-actions').boundingBox()
      assert.ok(Math.abs(inline.x - controls.x) < 1, 'progress and priorities align to the far left')
      assert.ok(Math.abs(action.x + action.width - controls.x - controls.width) < 1, 'create button aligns to the far right')
      if (width >= 768) {
        const navigation = await nav.boundingBox()
        const rightAction = await page.locator('.page-actions > button').first().boundingBox()
        assert.ok(inline.x + inline.width <= navigation.x, 'left controls do not overlap navigation')
        assert.ok(navigation.x + navigation.width <= rightAction.x, 'navigation does not overlap right actions')
      }
      if (path === 'kanban') {
        for (const id of ['idea', 'todo', 'in_progress', 'done', 'archived']) {
          const column = page.locator(`[data-column-id="${id}"]`)
          await column.scrollIntoViewIfNeeded()
          assert.ok((await column.boundingBox()).x >= 0, `${id} must remain reachable`)
        }
        await page.locator('[data-column-id="idea"]').scrollIntoViewIfNeeded()
      }
      await page.screenshot({ path: `test-results/redesign/${path}-${width}.png`, animations: 'disabled' })
      await page.getByRole('button', { name: path === 'habits' ? 'Nouvelle habitude' : 'Nouvelle tâche', exact: true }).click()
      await page.getByPlaceholder(path === 'habits' ? "Nom de l'habitude" : 'Titre', { exact: true }).waitFor()
      const bounds = await page.locator('.modal-sheet').boundingBox()
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'form fits viewport')
      await page.screenshot({ path: `test-results/redesign/${path}-form-${width}.png`, animations: 'disabled' })
      await page.getByRole('button', { name: 'Annuler', exact: true }).click()
    }
  }
  await page.goto('http://127.0.0.1:5173/#/habits')
  await page.locator('.skip-link').focus()
  await page.keyboard.press('Enter')
  assert.equal(new URL(page.url()).hash, '#/habits')
  assert.equal(await page.locator('#main-content').evaluate(el => el === document.activeElement), true)
  await page.getByRole('button', { name: 'Marquer fait', exact: true }).first().click()
  assert.equal(await page.getByRole('button', { name: 'Marquer non fait', exact: true }).count(), 2)
  await page.locator('[data-habit-id="habit-0"]').focus()
  await page.keyboard.press('Enter')
  await page.locator('.modal-sheet').waitFor()
  await page.getByRole('button', { name: 'Mois précédent' }).click()
  await page.getByRole('button', { name: 'Fermer', exact: true }).click()
  await page.getByRole('button', { name: 'Catégories', exact: true }).click()
  await page.getByRole('heading', { name: 'Catégories', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Fermer', exact: true }).click()
  await page.getByRole('button', { name: 'Nouvelle habitude', exact: true }).click()
  await page.getByPlaceholder("Nom de l'habitude").fill('Une nouvelle routine')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByText('Une nouvelle routine', { exact: true }).waitFor()
  await page.getByRole('navigation').getByRole('link', { name: 'Tâches' }).click()
  await page.getByRole('button', { name: 'Nouvelle tâche', exact: true }).click()
  await page.getByPlaceholder('Titre', { exact: true }).fill('Une nouvelle idée')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByText('Une nouvelle idée', { exact: true }).waitFor()
  const dragged = page.locator('[data-task-id="task-0"]')
  const target = page.locator('[data-column-id="todo"]')
  const from = await dragged.boundingBox()
  const to = await target.boundingBox()
  await page.mouse.move(from.x + 40, from.y + 30)
  await page.mouse.down()
  await page.mouse.move(from.x + 50, from.y + 30, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 20 })
  await page.mouse.up()
  await target.locator('[data-task-id="task-0"]').waitFor()
  await expect(page.locator('[data-task-id="task-0"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Haute', exact: true }).click()
  await expect(page.locator('[data-task-id]')).toHaveCount(1)
  habits = []
  await page.goto('http://127.0.0.1:5173/#/habits')
  await page.getByRole('heading', { name: 'Tout commence par un petit geste.' }).waitFor()
  await page.getByRole('button', { name: 'Créer une habitude' }).click()
  await page.getByPlaceholder("Nom de l'habitude").waitFor()
  assert.deepEqual(errors, [])
  console.log('OK: 2 pages × 4 widths, forms, keyboard, completion, calendar, categories, creation, filtering, drag/drop, empty state; no browser errors.')
} finally {
  await browser.close()
}
