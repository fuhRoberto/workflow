import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }
interface Context { env: Env; params: { id: string; date: string } }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestDelete = async ({ env, params }: Context) => {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.date)) return json({ error: 'invalid date' }, 400)

    await env.DB.prepare(
      `DELETE FROM habit_logs WHERE habit_id = ? AND completed_date = ?`
    ).bind(params.id, params.date).run()

    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
