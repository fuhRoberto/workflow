function toUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function previousDay(date: string): string {
  const d = toUTC(date)
  d.setUTCDate(d.getUTCDate() - 1)
  return fmt(d)
}

export function calculateCurrentStreak(dates: string[], today: string): number {
  if (dates.length === 0) return 0
  const set = new Set(dates)
  let streak = 0
  let cursor = today
  while (set.has(cursor)) {
    streak++
    cursor = previousDay(cursor)
  }
  return streak
}

