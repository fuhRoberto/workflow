import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const events = await env.DB.prepare(
      `SELECT * FROM events ORDER BY start_at`
    ).all()
    return json({ events: events.results })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  try {
    const body = await request.json() as {
      title: string
      note?: string
      start_at: string
      duration_minutes?: number
      color?: string
    }

    if (!body.title?.trim()) return json({ error: 'title required' }, 400)
    if (!body.start_at) return json({ error: 'start_at required' }, 400)
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(body.start_at))
      return json({ error: 'start_at must be ISO datetime (YYYY-MM-DDTHH:MM)' }, 400)

    const duration = body.duration_minutes ?? 60
    if (duration < 1 || duration > 1440) return json({ error: 'duration must be 1–1440 minutes' }, 400)

    const color = body.color ?? '#6366f1'

    const event = await env.DB.prepare(
      `INSERT INTO events (title, note, start_at, duration_minutes, color)
       VALUES (?, ?, ?, ?, ?)
       RETURNING *`
    ).bind(
      body.title.trim(),
      body.note?.trim() ?? null,
      body.start_at,
      duration,
      color
    ).first()

    return json({ event }, 201)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
