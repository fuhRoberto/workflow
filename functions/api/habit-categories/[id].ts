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

export const onRequestPut = async ({ env, request, params }: { env: Env; request: Request; params: { id: string } }) => {
  try {
    const body = await request.json() as { name?: string; color?: string }
    const fields: string[] = []
    const values: unknown[] = []

    if (body.name?.trim()) { fields.push('name = ?'); values.push(body.name.trim()) }
    if (body.color) { fields.push('color = ?'); values.push(body.color) }

    if (fields.length === 0) return json({ error: 'nothing to update' }, 400)

    values.push(params.id)
    const category = await env.DB.prepare(
      `UPDATE habit_categories SET ${fields.join(', ')} WHERE id = ? RETURNING *`
    ).bind(...values).first()

    if (!category) return json({ error: 'not found' }, 404)
    return json(category)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestDelete = async ({ env, params }: { env: Env; params: { id: string } }) => {
  try {
    await env.DB.prepare(`DELETE FROM habit_categories WHERE id = ?`).bind(params.id).run()
    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
