import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }
interface Context { env: Env; request: Request; params: { id: string } }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestPut = async ({ env, request, params }: Context) => {
  try {
    const body = await request.json() as {
      title?: string
      note?: string | null
      start_at?: string
      duration_minutes?: number
      color?: string
    }

    if (body.start_at && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(body.start_at))
      return json({ error: 'start_at must be ISO datetime (YYYY-MM-DDTHH:MM)' }, 400)
    if (body.duration_minutes !== undefined && (body.duration_minutes < 1 || body.duration_minutes > 1440))
      return json({ error: 'duration must be 1–1440 minutes' }, 400)

    const existing = await env.DB.prepare(
      `SELECT * FROM events WHERE id = ?`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)

    const event = await env.DB.prepare(
      `UPDATE events
       SET title = ?, note = ?, start_at = ?, duration_minutes = ?, color = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING *`
    ).bind(
      body.title?.trim() ?? existing.title,
      'note' in body ? (body.note?.trim() ?? null) : existing.note,
      body.start_at ?? existing.start_at,
      body.duration_minutes ?? existing.duration_minutes,
      body.color ?? existing.color ?? '#6366f1',
      params.id
    ).first()

    return json({ event })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestDelete = async ({ env, params }: Context) => {
  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM events WHERE id = ?`
    ).bind(params.id).first()

    if (!existing) return json({ error: 'not found' }, 404)

    await env.DB.prepare(`DELETE FROM events WHERE id = ?`).bind(params.id).run()

    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
