import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }
interface Context { env: Env; request: Request; params: { id: string } }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
  })
}

const VALID_PRIORITIES = ['low', 'medium', 'high']
const VALID_COLUMNS = ['idea', 'todo', 'in_progress', 'done', 'archived']

export const onRequestPut = async ({ env, request, params }: Context) => {
  try {
    const body = await request.json() as {
      title?: string
      description?: string | null
      priority?: string
      column_id?: string
      due_date?: string | null
      position?: number
      tags?: string[]
    }

    if (body.priority && !VALID_PRIORITIES.includes(body.priority))
      return json({ error: 'invalid priority' }, 400)
    if (body.column_id && !VALID_COLUMNS.includes(body.column_id))
      return json({ error: 'invalid column' }, 400)
    if ('title' in body && !body.title?.trim())
      return json({ error: 'title required' }, 400)

    const existing = await env.DB.prepare(
      `SELECT * FROM tasks WHERE id = ?`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)

    const tags = 'tags' in body ? JSON.stringify(body.tags ?? []) : existing.tags as string

    const task = await env.DB.prepare(
      `UPDATE tasks
       SET title = ?, description = ?, priority = ?, column_id = ?,
           due_date = ?, position = ?, tags = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    ).bind(
      body.title?.trim() ?? existing.title,
      'description' in body ? (body.description?.trim() ?? null) : existing.description,
      body.priority ?? existing.priority,
      body.column_id ?? existing.column_id,
      'due_date' in body ? (body.due_date ?? null) : existing.due_date,
      body.position ?? existing.position,
      tags,
      params.id
    ).first() as Record<string, unknown> | null

    if (!task) return json({ error: 'update failed' }, 500)

    if (body.column_id && body.column_id !== existing.column_id) {
      await env.DB.prepare(
        `UPDATE task_column_history SET left_at = datetime('now') WHERE task_id = ? AND left_at IS NULL`
      ).bind(params.id).run()

      if (!['done', 'archived'].includes(body.column_id)) {
        await env.DB.prepare(
          `INSERT INTO task_column_history (task_id, column_id) VALUES (?, ?)`
        ).bind(params.id, body.column_id).run()
      }
    }

    const parsedTags = JSON.parse(task.tags as string || '[]') as string[]
    return json({ task: { ...task, tags: parsedTags } })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestDelete = async ({ env, params }: Context) => {
  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM tasks WHERE id = ?`
    ).bind(params.id).first()

    if (!existing) return json({ error: 'not found' }, 404)

    await env.DB.prepare(`DELETE FROM tasks WHERE id = ?`).bind(params.id).run()

    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
