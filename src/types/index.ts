export interface HabitCategory {
  id: string
  name: string
  color: string
  position: number
  created_at: string
}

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
  target_count: number
  category_id?: string
  created_at: string
  archived_at?: string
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

