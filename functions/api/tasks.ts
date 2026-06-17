import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const tasks = await env.DB.prepare(
      `SELECT * FROM tasks WHERE parent_task_id IS NULL ORDER BY column_id, position`
    ).all()

    const subtasks = await env.DB.prepare(
      `SELECT * FROM tasks WHERE parent_task_id IS NOT NULL ORDER BY position`
    ).all()

    const subtasksByParent: Record<string, unknown[]> = {}
    for (const s of subtasks.results as { parent_task_id: string }[]) {
      if (!subtasksByParent[s.parent_task_id]) subtasksByParent[s.parent_task_id] = []
      subtasksByParent[s.parent_task_id].push(s)
    }

    const result = (tasks.results as { id: string; tags: string }[]).map((t) => ({
      ...t,
      tags: JSON.parse(t.tags || '[]') as string[],
      subtasks: subtasksByParent[t.id] ?? [],
    }))

    return json({ tasks: result })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  try {
    const body = await request.json() as {
      title: string
      description?: string
      priority?: string
      column_id?: string
      due_date?: string
      position?: number
      tags?: string[]
      parent_task_id?: string
    }

    if (!body.title?.trim()) return json({ error: 'title required' }, 400)

    const priority = body.priority ?? 'medium'
    const column_id = body.column_id ?? 'todo'
    const validPriorities = ['low', 'medium', 'high']
    const validColumns = ['idea', 'todo', 'in_progress', 'done', 'archived']
    if (!validPriorities.includes(priority)) return json({ error: 'invalid priority' }, 400)
    if (!validColumns.includes(column_id)) return json({ error: 'invalid column' }, 400)

    const last = await env.DB.prepare(
      `SELECT MAX(position) as pos FROM tasks WHERE column_id = ?`
    ).bind(column_id).first() as { pos: number | null } | null
    const position = body.position ?? ((last?.pos ?? 0) + 1000)

    const tags = JSON.stringify(body.tags ?? [])

    const task = await env.DB.prepare(
      `INSERT INTO tasks (title, description, priority, column_id, due_date, position, tags, parent_task_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    ).bind(
      body.title.trim(),
      body.description?.trim() ?? null,
      priority,
      column_id,
      body.due_date ?? null,
      position,
      tags,
      body.parent_task_id ?? null
    ).first() as Record<string, unknown> | null

    if (!task) return json({ error: 'insert failed' }, 500)

    if (!['done', 'archived'].includes(column_id)) {
      await env.DB.prepare(
        `INSERT INTO task_column_history (task_id, column_id) VALUES (?, ?)`
      ).bind(task.id as string, column_id).run()
    }

    return json({ task: { ...task, tags: body.tags ?? [], subtasks: [] } }, 201)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
