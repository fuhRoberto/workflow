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

export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const result = await env.DB.prepare(
      `SELECT * FROM habit_categories ORDER BY position ASC, created_at ASC`
    ).all()
    return json(result.results)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  try {
    const body = await request.json() as { name?: string; color?: string }
    if (!body.name?.trim()) return json({ error: 'name required' }, 400)

    const maxPos = await env.DB.prepare(
      `SELECT COALESCE(MAX(position), 0) as max_pos FROM habit_categories`
    ).first<{ max_pos: number }>()

    const category = await env.DB.prepare(
      `INSERT INTO habit_categories (name, color, position) VALUES (?, ?, ?) RETURNING *`
    ).bind(body.name.trim(), body.color ?? '#6b7280', (maxPos?.max_pos ?? 0) + 1000).first()

    return json(category, 201)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
