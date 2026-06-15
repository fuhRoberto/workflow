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

export const onRequestPatch = async ({ env, request }: { env: Env; request: Request }) => {
  try {
    const body = await request.json() as { ids: string[] }
    if (!Array.isArray(body.ids) || body.ids.some(id => typeof id !== 'string')) return json({ error: 'ids required' }, 400)

    const statements = body.ids.map((id, i) =>
      env.DB.prepare(`UPDATE habits SET position = ? WHERE id = ? AND archived_at IS NULL`).bind(i, id)
    )

    await env.DB.batch(statements)
    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
