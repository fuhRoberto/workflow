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
    }

    const existing = await env.DB.prepare(
      `SELECT * FROM habits WHERE id = ? AND archived_at IS NULL`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)

    const updated = await env.DB.prepare(
      `UPDATE habits
       SET name = ?, frequency = ?, custom_days = ?, reminder_time = ?, icon = ?
       WHERE id = ?
       RETURNING *`
    )
      .bind(
        body.name ?? existing.name,
        body.frequency ?? existing.frequency,
        'custom_days' in body ? body.custom_days : existing.custom_days,
        'reminder_time' in body ? body.reminder_time : existing.reminder_time,
        'icon' in body ? body.icon : existing.icon,
        params.id
      )
      .first()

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
