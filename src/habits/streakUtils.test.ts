import { calculateCurrentStreak, previousDay } from './streakUtils'

const TODAY = '2026-06-15'

describe('previousDay', () => {
  it('returns the previous calendar day', () => {
    expect(previousDay('2026-06-15')).toBe('2026-06-14')
    expect(previousDay('2026-03-01')).toBe('2026-02-28')
    expect(previousDay('2026-01-01')).toBe('2025-12-31')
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

