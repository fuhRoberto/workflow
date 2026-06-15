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

function parseNote(row: Record<string, unknown>) {
  return {
    ...row,
    tags: (() => { try { return JSON.parse(row.tags as string || '[]') } catch { return [] } })(),
  }
}

export const onRequestPut = async ({ env, request, params }: Context) => {
  try {
    const body = await request.json() as {
      title?: string
      body?: string
      tags?: string[]
    }

    const existing = await env.DB.prepare(
      `SELECT * FROM notes WHERE id = ?`
    ).bind(params.id).first() as Record<string, unknown> | null

    if (!existing) return json({ error: 'not found' }, 404)

    const row = await env.DB.prepare(
      `UPDATE notes SET title = ?, body = ?, tags = ?, updated_at = datetime('now')
       WHERE id = ? RETURNING *`
    )
      .bind(
        'title' in body ? (body.title ?? '').trim() : existing.title,
        'body' in body ? (body.body ?? '') : existing.body,
        'tags' in body ? JSON.stringify(body.tags) : existing.tags,
        params.id
      )
      .first() as Record<string, unknown> | null

    if (!row) return json({ error: 'update failed' }, 500)
    return json({ note: parseNote(row) })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestDelete = async ({ env, params }: Context) => {
  try {
    const existing = await env.DB.prepare(
      `SELECT id FROM notes WHERE id = ?`
    ).bind(params.id).first()

    if (!existing) return json({ error: 'not found' }, 404)

    await env.DB.prepare(`DELETE FROM notes WHERE id = ?`).bind(params.id).run()
    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
