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

function nextDay(date: string): string {
  const d = toUTC(date)
  d.setUTCDate(d.getUTCDate() + 1)
  return fmt(d)
}

export function lastNDays(today: string, n: number): string[] {
  const result: string[] = []
  const d = toUTC(today)
  for (let i = 0; i < n; i++) {
    result.unshift(fmt(d))
    d.setUTCDate(d.getUTCDate() - 1)
  }
  return result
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

export function calculateMaxStreak(dates: string[]): number {
  if (dates.length === 0) return 0
  const sorted = [...dates].sort()
  let max = 1
  let current = 1
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === nextDay(sorted[i - 1])) {
      current++
      if (current > max) max = current
    } else if (sorted[i] !== sorted[i - 1]) {
      current = 1
    }
  }
  return max
}

export function completionRate(dates: string[], days: number, today: string): number {
  if (days === 0) return 0
  const range = lastNDays(today, days)
  const set = new Set(dates)
  const completed = range.filter(d => set.has(d)).length
  return Math.round((completed / days) * 100)
}
