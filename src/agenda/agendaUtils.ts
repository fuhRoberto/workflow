import type { CalendarEvent } from '../types'

function toUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function getWeekDays(date: string): string[] {
  const d = toUTC(date)
  const dow = d.getUTCDay()
  d.setUTCDate(d.getUTCDate() - dow)
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(d)
    day.setUTCDate(d.getUTCDate() + i)
    return fmt(day)
  })
}

export function getMonthGrid(year: number, month: number): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, month - 1, 1))
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const startPad = firstDay.getUTCDay()

  const cells: (string | null)[] = Array(startPad).fill(null)
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }
  return cells
}

export function eventDate(event: CalendarEvent): string {
  return event.start_at.slice(0, 10)
}

export function eventTime(event: CalendarEvent): string {
  return event.start_at.slice(11, 16)
}

export function eventsForDay(events: CalendarEvent[], day: string): CalendarEvent[] {
  return events
    .filter(e => eventDate(e) === day)
    .sort((a, b) => a.start_at.localeCompare(b.start_at))
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h}h` : `${h}h${m}`
}

export function endTime(event: CalendarEvent): string {
  const [hh, mm] = event.start_at.slice(11, 16).split(':').map(Number)
  const totalMins = hh * 60 + mm + event.duration_minutes
  const eh = Math.floor(totalMins / 60) % 24
  const em = totalMins % 60
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`
}
