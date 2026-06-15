import { describe, it, expect } from 'vitest'
import {
  getWeekDays, getMonthGrid, eventsForDay,
  formatDuration, endTime, eventDate, eventTime,
} from './agendaUtils'
import type { CalendarEvent } from '../types'

function makeEvent(overrides: Partial<CalendarEvent> & { id: string }): CalendarEvent {
  return {
    title: 'Test',
    start_at: '2026-06-15T09:00',
    duration_minutes: 60,
    color: '#6366f1',
    created_at: '2026-06-15T00:00:00',
    updated_at: '2026-06-15T00:00:00',
    ...overrides,
  }
}

describe('getWeekDays', () => {
  it('returns 7 days starting Sunday', () => {
    const days = getWeekDays('2026-06-15') // Monday
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2026-06-14') // Sunday
    expect(days[6]).toBe('2026-06-20') // Saturday
  })

  it('works when given Sunday', () => {
    const days = getWeekDays('2026-06-14')
    expect(days[0]).toBe('2026-06-14')
    expect(days[6]).toBe('2026-06-20')
  })

  it('crosses month boundary correctly', () => {
    const days = getWeekDays('2026-06-01')
    expect(days[0]).toBe('2026-05-31')
    expect(days[1]).toBe('2026-06-01')
  })
})

describe('getMonthGrid', () => {
  it('June 2026 starts on Monday (pad=1)', () => {
    const grid = getMonthGrid(2026, 6)
    expect(grid[0]).toBeNull()
    expect(grid[1]).toBe('2026-06-01')
  })

  it('contains correct number of days', () => {
    const grid = getMonthGrid(2026, 6)
    const days = grid.filter(Boolean)
    expect(days).toHaveLength(30)
    expect(days[days.length - 1]).toBe('2026-06-30')
  })

  it('February leap year has 29 days', () => {
    const grid = getMonthGrid(2024, 2)
    expect(grid.filter(Boolean)).toHaveLength(29)
  })
})

describe('eventsForDay', () => {
  const events = [
    makeEvent({ id: '1', start_at: '2026-06-15T09:00', title: 'Morning' }),
    makeEvent({ id: '2', start_at: '2026-06-15T14:00', title: 'Afternoon' }),
    makeEvent({ id: '3', start_at: '2026-06-16T10:00', title: 'Next day' }),
  ]

  it('filters events for given day', () => {
    expect(eventsForDay(events, '2026-06-15')).toHaveLength(2)
    expect(eventsForDay(events, '2026-06-16')).toHaveLength(1)
  })

  it('returns empty for day with no events', () => {
    expect(eventsForDay(events, '2026-06-17')).toHaveLength(0)
  })

  it('sorts by start_at', () => {
    const result = eventsForDay(events, '2026-06-15')
    expect(result[0].title).toBe('Morning')
    expect(result[1].title).toBe('Afternoon')
  })
})

describe('eventDate / eventTime', () => {
  it('extracts date from start_at', () => {
    expect(eventDate(makeEvent({ id: '1', start_at: '2026-06-15T09:30' }))).toBe('2026-06-15')
  })

  it('extracts time from start_at', () => {
    expect(eventTime(makeEvent({ id: '1', start_at: '2026-06-15T09:30' }))).toBe('09:30')
  })
})

describe('formatDuration', () => {
  it('formats minutes under 1h', () => {
    expect(formatDuration(30)).toBe('30min')
    expect(formatDuration(45)).toBe('45min')
  })

  it('formats exact hours', () => {
    expect(formatDuration(60)).toBe('1h')
    expect(formatDuration(120)).toBe('2h')
  })

  it('formats hours and minutes', () => {
    expect(formatDuration(90)).toBe('1h30')
    expect(formatDuration(75)).toBe('1h15')
  })
})

describe('endTime', () => {
  it('calculates end time', () => {
    const e = makeEvent({ id: '1', start_at: '2026-06-15T09:00', duration_minutes: 60 })
    expect(endTime(e)).toBe('10:00')
  })

  it('handles minutes crossing hour boundary', () => {
    const e = makeEvent({ id: '1', start_at: '2026-06-15T09:45', duration_minutes: 30 })
    expect(endTime(e)).toBe('10:15')
  })

  it('wraps at midnight', () => {
    const e = makeEvent({ id: '1', start_at: '2026-06-15T23:30', duration_minutes: 60 })
    expect(endTime(e)).toBe('00:30')
  })
})
