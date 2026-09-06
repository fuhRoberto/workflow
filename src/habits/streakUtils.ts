export function previousDay(date: string): string {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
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

