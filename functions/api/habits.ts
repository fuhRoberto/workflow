import type { D1Database } from '@cloudflare/workers-types'

interface Env {
  DB: D1Database
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestGet: (ctx: { env: Env }) => Promise<Response> = async ({ env }) => {
  try {
    const habits = await env.DB.prepare(
      `SELECT * FROM habits WHERE archived_at IS NULL ORDER BY position ASC, created_at ASC`
    ).all()

    const logs = await env.DB.prepare(
      `SELECT habit_id, completed_date, count FROM habit_logs
       WHERE completed_date >= date('now', '-400 days')
       ORDER BY completed_date`
    ).all()

    const logsByHabit: Record<string, { date: string; count: number }[]> = {}
    for (const row of logs.results as { habit_id: string; completed_date: string; count: number }[]) {
      if (!logsByHabit[row.habit_id]) logsByHabit[row.habit_id] = []
      logsByHabit[row.habit_id].push({ date: row.completed_date, count: row.count })
    }

    const result = (habits.results as { id: string; tags: string }[]).map((h) => ({
      ...h,
      tags: (() => { try { return JSON.parse(h.tags || '[]') } catch { return [] } })(),
      logs: logsByHabit[h.id] ?? [],
    }))

    return json({ habits: result })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestPost: (ctx: { env: Env; request: Request }) => Promise<Response> = async ({
  env,
  request,
}) => {
  try {
    const body = await request.json() as {
      name: string
      frequency: string
      custom_days?: string
      reminder_time?: string
      icon?: string
      description?: string
      tags?: string[]
      target_count?: number
      category_id?: string | null
      position?: number
    }

    if (!body.name?.trim()) return json({ error: 'name required' }, 400)
    if (!['daily', 'weekly', 'custom'].includes(body.frequency))
      return json({ error: 'invalid frequency' }, 400)

    const row = await env.DB.prepare(
      `INSERT INTO habits (name, frequency, custom_days, reminder_time, icon, description, tags, target_count, category_id, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
      .bind(
        body.name.trim(),
        body.frequency,
        body.custom_days ?? null,
        body.reminder_time ?? null,
        body.icon ?? null,
        body.description ?? null,
        JSON.stringify(body.tags ?? []),
        body.target_count ?? 1,
        body.category_id ?? null,
        body.position ?? 0
      )
      .first() as Record<string, unknown> | null

    if (!row) return json({ error: 'insert failed' }, 500)
    const result = { ...row, tags: (() => { try { return JSON.parse(row.tags as string || '[]') } catch { return [] } })() }
    return json({ habit: result }, 201)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
