import { json, type Env } from '../../../_utils'

interface Context { env: Env; params: { id: string; date: string } }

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
