import { groupByColumn, filterByPriority, nextPosition, positionBetween } from './kanbanUtils'
import type { Task } from '../types'

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: 'Task',
    description: undefined,
    priority: 'medium',
    column_id: 'todo',
    due_date: undefined,
    position: 1000,
    tags: [],
    created_at: '2026-06-15T00:00:00',
    updated_at: '2026-06-15T00:00:00',
    ...overrides,
  }
}

describe('groupByColumn', () => {
  it('groups tasks into correct columns', () => {
    const tasks = [
      makeTask({ id: '1', column_id: 'todo', position: 1000 }),
      makeTask({ id: '2', column_id: 'done', position: 1000 }),
      makeTask({ id: '3', column_id: 'todo', position: 2000 }),
    ]
    const grouped = groupByColumn(tasks)
    expect(grouped.todo).toHaveLength(2)
    expect(grouped.done).toHaveLength(1)
    expect(grouped.idea).toHaveLength(0)
    expect(grouped.in_progress).toHaveLength(0)
    expect(grouped.archived).toHaveLength(0)
  })

  it('sorts tasks by position within column', () => {
    const tasks = [
      makeTask({ id: '1', column_id: 'todo', position: 3000 }),
      makeTask({ id: '2', column_id: 'todo', position: 1000 }),
      makeTask({ id: '3', column_id: 'todo', position: 2000 }),
    ]
    const grouped = groupByColumn(tasks)
    expect(grouped.todo.map(t => t.id)).toEqual(['2', '3', '1'])
  })
})

describe('filterByPriority', () => {
  const tasks = [
    makeTask({ id: '1', priority: 'low' }),
    makeTask({ id: '2', priority: 'medium' }),
    makeTask({ id: '3', priority: 'high' }),
    makeTask({ id: '4', priority: 'high' }),
  ]

  it('returns all tasks for "all"', () => {
    expect(filterByPriority(tasks, 'all')).toHaveLength(4)
  })

  it('filters by low priority', () => {
    expect(filterByPriority(tasks, 'low')).toHaveLength(1)
    expect(filterByPriority(tasks, 'low')[0].id).toBe('1')
  })

  it('filters by high priority', () => {
    expect(filterByPriority(tasks, 'high')).toHaveLength(2)
  })

  it('returns empty when no match', () => {
    expect(filterByPriority([], 'high')).toHaveLength(0)
  })
})

describe('nextPosition', () => {
  it('returns 1000 for empty column', () => {
    expect(nextPosition([])).toBe(1000)
  })

  it('returns max position + 1000', () => {
    const tasks = [
      makeTask({ id: '1', position: 1000 }),
      makeTask({ id: '2', position: 3000 }),
    ]
    expect(nextPosition(tasks)).toBe(4000)
  })
})

describe('positionBetween', () => {
  it('returns midpoint between two tasks', () => {
    const before = makeTask({ id: '1', position: 1000 })
    const after = makeTask({ id: '2', position: 3000 })
    expect(positionBetween(before, after)).toBe(2000)
  })

  it('places before first task when no before', () => {
    const after = makeTask({ id: '1', position: 2000 })
    expect(positionBetween(undefined, after)).toBe(1000)
  })

  it('places after last task when no after', () => {
    const before = makeTask({ id: '1', position: 1000 })
    expect(positionBetween(before, undefined)).toBe(2000)
  })

  it('works with both undefined', () => {
    expect(positionBetween(undefined, undefined)).toBe(1000)
  })
})
