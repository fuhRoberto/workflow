import type { Task, TaskColumn } from '../types'

export function groupByColumn(tasks: Task[]): Record<TaskColumn, Task[]> {
  const cols: Record<TaskColumn, Task[]> = {
    idea: [], todo: [], in_progress: [], done: [], archived: [],
  }
  for (const t of tasks) {
    cols[t.column_id].push(t)
  }
  for (const col of Object.values(cols)) {
    col.sort((a, b) => a.position - b.position)
  }
  return cols
}

export function nextPosition(tasksInColumn: Task[]): number {
  if (tasksInColumn.length === 0) return 1000
  return Math.max(...tasksInColumn.map(t => t.position)) + 1000
}

export function positionBetween(before: Task | undefined, after: Task | undefined): number {
  const a = before?.position ?? 0
  const b = after?.position ?? a + 2000
  return Math.round((a + b) / 2)
}
