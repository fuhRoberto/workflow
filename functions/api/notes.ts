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

function parseNote(row: Record<string, unknown>) {
  return {
    ...row,
    tags: (() => { try { return JSON.parse(row.tags as string || '[]') } catch { return [] } })(),
  }
}

export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const result = await env.DB.prepare(
      `SELECT * FROM notes ORDER BY updated_at DESC`
    ).all()

    return json({ notes: ((result.results ?? []) as Record<string, unknown>[]).map(parseNote) })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}

export const onRequestPost = async ({ env, request }: { env: Env; request: Request }) => {
  try {
    const body = await request.json() as {
      title?: string
      body?: string
      tags?: string[]
    }

    const row = await env.DB.prepare(
      `INSERT INTO notes (title, body, tags) VALUES (?, ?, ?) RETURNING *`
    )
      .bind(
        (body.title ?? '').trim(),
        body.body ?? '',
        JSON.stringify(body.tags ?? [])
      )
      .first() as Record<string, unknown> | null

    if (!row) return json({ error: 'insert failed' }, 500)
    return json({ note: parseNote(row) }, 201)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
}
