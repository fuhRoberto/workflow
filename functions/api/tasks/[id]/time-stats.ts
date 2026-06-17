import type { D1Database } from '@cloudflare/workers-types'

interface Env { DB: D1Database }
interface Context { env: Env; params: { id: string } }

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
  })
}

export const onRequestGet = async ({ env, params }: Context) => {
  try {
    const rows = await env.DB.prepare(
      `SELECT column_id, entered_at, left_at
       FROM task_column_history
       WHERE task_id = ?
       ORDER BY entered_at`
    ).bind(params.id).all()

    const stats: Record<string, number> = {}
    const now = Date.now()

    for (const row of rows.results as { column_id: string; entered_at: string; left_at: string | null }[]) {
      const entered = new Date(row.entered_at).getTime()
      const left = row.left_at ? new Date(row.left_at).getTime() : now
      const durationMs = Math.max(0, left - entered)
      stats[row.column_id] = (stats[row.column_id] ?? 0) + durationMs
    }

    return json({ stats })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
