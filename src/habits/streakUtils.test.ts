import {
  calculateCurrentStreak,
  calculateMaxStreak,
  completionRate,
  lastNDays,
  previousDay,
} from './streakUtils'

const TODAY = '2026-06-15'

describe('previousDay', () => {
  it('returns the previous calendar day', () => {
    expect(previousDay('2026-06-15')).toBe('2026-06-14')
    expect(previousDay('2026-03-01')).toBe('2026-02-28')
    expect(previousDay('2026-01-01')).toBe('2025-12-31')
  })
})

describe('lastNDays', () => {
  it('returns n days ending on today inclusive', () => {
    const days = lastNDays('2026-06-15', 3)
    expect(days).toEqual(['2026-06-13', '2026-06-14', '2026-06-15'])
  })

  it('returns single day for n=1', () => {
    expect(lastNDays('2026-06-15', 1)).toEqual(['2026-06-15'])
  })
})

describe('calculateCurrentStreak', () => {
  it('returns 0 for empty logs', () => {
    expect(calculateCurrentStreak([], TODAY)).toBe(0)
  })

  it('returns 0 if today not completed', () => {
    expect(calculateCurrentStreak(['2026-06-14', '2026-06-13'], TODAY)).toBe(0)
  })

  it('returns 1 if only today completed', () => {
    expect(calculateCurrentStreak([TODAY], TODAY)).toBe(1)
  })

  it('counts consecutive days back from today', () => {
    const dates = ['2026-06-13', '2026-06-14', '2026-06-15']
    expect(calculateCurrentStreak(dates, TODAY)).toBe(3)
  })

  it('stops at a gap', () => {
    const dates = ['2026-06-10', '2026-06-14', '2026-06-15']
    expect(calculateCurrentStreak(dates, TODAY)).toBe(2)
  })

  it('ignores duplicates', () => {
    const dates = [TODAY, TODAY, '2026-06-14']
    expect(calculateCurrentStreak(dates, TODAY)).toBe(2)
  })
})

describe('calculateMaxStreak', () => {
  it('returns 0 for empty logs', () => {
    expect(calculateMaxStreak([])).toBe(0)
  })

  it('returns 1 for single entry', () => {
    expect(calculateMaxStreak(['2026-06-15'])).toBe(1)
  })

  it('finds max among multiple streaks', () => {
    const dates = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-10', '2026-06-11']
    expect(calculateMaxStreak(dates)).toBe(3)
  })

  it('handles unsorted input', () => {
    const dates = ['2026-06-11', '2026-06-01', '2026-06-02', '2026-06-10', '2026-06-03']
    expect(calculateMaxStreak(dates)).toBe(3)
  })

  it('ignores duplicate dates', () => {
    const dates = ['2026-06-01', '2026-06-01', '2026-06-02']
    expect(calculateMaxStreak(dates)).toBe(2)
  })
})

describe('completionRate', () => {
  it('returns 0 for no completions', () => {
    expect(completionRate([], 7, TODAY)).toBe(0)
  })

  it('returns 100 if every day in range completed', () => {
    const dates = lastNDays(TODAY, 7)
    expect(completionRate(dates, 7, TODAY)).toBe(100)
  })

  it('returns correct percentage', () => {
    const dates = ['2026-06-14', '2026-06-15']
    expect(completionRate(dates, 7, TODAY)).toBe(29)
  })

  it('ignores dates outside range', () => {
    const dates = ['2026-05-01', '2026-06-15']
    expect(completionRate(dates, 7, TODAY)).toBe(14)
  })
})
