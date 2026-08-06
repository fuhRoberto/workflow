export async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

export function isDesktop(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
}

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}
