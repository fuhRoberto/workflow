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
      start_at?: string
      duration_minutes?: number
      note?: string | null
    }

    const existing = await env.DB.prepare(
      `SELECT * FROM events WHERE id = ?`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)

    const event = await env.DB.prepare(
      `UPDATE events
       SET title = ?, start_at = ?, duration_minutes = ?, note = ?, updated_at = datetime('now')
       WHERE id = ? RETURNING *`
    ).bind(
      body.title?.trim() ?? existing.title,
      body.start_at ?? existing.start_at,
      body.duration_minutes ?? existing.duration_minutes,
      'note' in body ? (body.note ?? null) : existing.note,
      params.id,
    ).first()

    if (!event) return json({ error: 'update failed' }, 500)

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
