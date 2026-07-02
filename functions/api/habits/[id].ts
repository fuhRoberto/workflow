import type { D1Database } from '@cloudflare/workers-types'

interface Env {
  DB: D1Database
}

interface Context {
  env: Env
  request: Request
  params: { id: string }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestPut = async ({ env, request, params }: Context) => {
  try {
    const body = await request.json() as {
      name?: string
      frequency?: string
      custom_days?: string | null
      reminder_time?: string | null
      icon?: string | null
      description?: string | null
      position?: number
      tags?: string[]
      target_count?: number
      category_id?: string | null
    }

    const existing = await env.DB.prepare(
      `SELECT * FROM habits WHERE id = ? AND archived_at IS NULL`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)
    if ('name' in body && !body.name?.trim()) return json({ error: 'name required' }, 400)

    const row = await env.DB.prepare(
      `UPDATE habits
       SET name = ?, frequency = ?, custom_days = ?, reminder_time = ?, icon = ?,
           description = ?, position = ?, tags = ?, target_count = ?, category_id = ?
       WHERE id = ?
       RETURNING *`
    )
      .bind(
        body.name ?? existing.name,
        body.frequency ?? existing.frequency,
        'custom_days' in body ? body.custom_days : existing.custom_days,
        'reminder_time' in body ? body.reminder_time : existing.reminder_time,
        'icon' in body ? body.icon : existing.icon,
        'description' in body ? body.description : existing.description,
        body.position ?? existing.position ?? 0,
        'tags' in body ? JSON.stringify(body.tags) : existing.tags,
        body.target_count ?? existing.target_count ?? 1,
        'category_id' in body ? body.category_id : existing.category_id,
        params.id
      )
      .first() as Record<string, unknown> | null

    if (!row) return json({ error: 'update failed' }, 500)
    const updated = { ...row, tags: (() => { try { return JSON.parse(row.tags as string || '[]') } catch { return [] } })() }
    return json({ habit: updated })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestDelete = async ({ env, params }: Context) => {
  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM habits WHERE id = ? AND archived_at IS NULL`
    ).bind(params.id).first()

    if (!existing) return json({ error: 'not found' }, 404)

    await env.DB.prepare(
      `UPDATE habits SET archived_at = datetime('now') WHERE id = ?`
    ).bind(params.id).run()

    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
