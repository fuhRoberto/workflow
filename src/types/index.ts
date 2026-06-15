export interface Habit {
  id: string
  name: string
  frequency: 'daily' | 'weekly' | 'custom'
  custom_days?: string
  reminder_time?: string
  icon?: string
  description?: string
  position: number
  tags: string[]
  created_at: string
  archived_at?: string
}

export interface HabitLog {
  id: string
  habit_id: string
  completed_date: string
  created_at: string
}

export type TaskColumn = 'idea' | 'todo' | 'in_progress' | 'done' | 'archived'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  title: string
  description?: string
  priority: TaskPriority
  column_id: TaskColumn
  due_date?: string
  position: number
  tags: string[]
  parent_task_id?: string
  subtasks?: Task[]
  created_at: string
  updated_at: string
}

export interface CalendarEvent {
  id: string
  title: string
  note?: string
  start_at: string
  duration_minutes: number
  color: string
  created_at: string
  updated_at: string
}

export interface Note {
  id: string
  title: string
  body: string
  tags: string[]
  created_at: string
  updated_at: string
}
