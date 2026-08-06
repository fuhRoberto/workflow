import type { D1Database } from '@cloudflare/workers-types'

export interface Env {
  DB: D1Database
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function parseTags(raw: string | null | undefined): string[] {
  try { return JSON.parse(raw || '[]') } catch { return [] }
}
