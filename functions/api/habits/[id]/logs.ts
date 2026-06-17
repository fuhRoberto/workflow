import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }
interface Context { env: Env; request: Request; params: { id: string } }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestPost = async ({ env, request, params }: Context) => {
  try {
    const body = await request.json() as { date?: string; count?: number }
    const date = body.date ?? new Date().toISOString().slice(0, 10)
    const count = body.count ?? 1

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'invalid date' }, 400)
    if (!Number.isInteger(count) || count < 0) return json({ error: 'invalid count' }, 400)

    const habit = await env.DB.prepare(
      `SELECT id FROM habits WHERE id = ? AND archived_at IS NULL`
    ).bind(params.id).first()

    if (!habit) return json({ error: 'not found' }, 404)

    if (count === 0) {
      await env.DB.prepare(
        `DELETE FROM habit_logs WHERE habit_id = ? AND completed_date = ?`
      ).bind(params.id, date).run()
    } else {
      await env.DB.prepare(
        `INSERT INTO habit_logs (habit_id, completed_date, count) VALUES (?, ?, ?)
         ON CONFLICT(habit_id, completed_date) DO UPDATE SET count = excluded.count`
      ).bind(params.id, date, count).run()
    }

    return json({ ok: true, date, count })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
