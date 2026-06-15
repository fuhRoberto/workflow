import { useState, useEffect, useCallback } from 'react'
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  closestCorners, type DragStartEvent, type DragEndEvent, type DragOverEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus, GripVertical, Pencil, Trash2, X, ChevronDown } from 'lucide-react'
import type { Task, TaskColumn, TaskPriority } from '../types'
import { groupByColumn, nextPosition, positionBetween } from '../kanban/kanbanUtils'

const COLUMNS: { id: TaskColumn; label: string; color: string }[] = [
  { id: 'idea',        label: 'Idée',     color: 'bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300' },
  { id: 'todo',        label: 'À faire',  color: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' },
  { id: 'in_progress', label: 'En cours', color: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400' },
  { id: 'done',        label: 'Fait',     color: 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400' },
  { id: 'archived',   label: 'Archivé',  color: 'bg-gray-50 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500' },
]

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low:    'bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-zinc-400',
  medium: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400',
  high:   'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400',
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Basse', medium: 'Moyenne', high: 'Haute',
}

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

type FormData = {
  title: string
  description: string
  priority: TaskPriority
  column_id: TaskColumn
  due_date: string
}

function TaskForm({
  initial, onSave, onClose,
}: {
  initial?: Partial<Task>
  onSave: (data: FormData) => Promise<void>
  onClose: () => void
}) {
  const [form, setForm] = useState<FormData>({
    title:       initial?.title ?? '',
    description: initial?.description ?? '',
    priority:    initial?.priority ?? 'medium',
    column_id:   initial?.column_id ?? 'todo',
    due_date:    initial?.due_date ?? '',
  })
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!form.title.trim()) return
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-end md:items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-zinc-900 rounded-xl w-full max-w-md p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-base text-gray-900 dark:text-zinc-50">
            {initial?.id ? 'Modifier la tâche' : 'Nouvelle tâche'}
          </h2>
          <button onClick={onClose} className="text-gray-300 hover:text-gray-500">
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <input
            autoFocus placeholder="Titre"
            value={form.title}
            onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />
          <textarea
            placeholder="Description (optionnelle)"
            value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            rows={3}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] resize-none bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-gray-500">
              Priorité
              <select value={form.priority}
                onChange={(e) => setForm(f => ({ ...f, priority: e.target.value as TaskPriority }))}
                className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100">
                <option value="low">Basse</option>
                <option value="medium">Moyenne</option>
                <option value="high">Haute</option>
              </select>
            </label>
            <label className="text-xs text-gray-500 dark:text-zinc-400">
              Colonne
              <select value={form.column_id}
                onChange={(e) => setForm(f => ({ ...f, column_id: e.target.value as TaskColumn }))}
                className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100">
                {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          </div>
          <label className="text-xs text-gray-500 dark:text-zinc-400">
            Date limite (optionnelle)
            <input type="date" value={form.due_date}
              onChange={(e) => setForm(f => ({ ...f, due_date: e.target.value }))}
              className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
            />
          </label>
        </div>

        <div className="flex gap-2 mt-5">
          <button onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
            Annuler
          </button>
          <button disabled={!form.title.trim() || saving} onClick={handleSave}
            className="flex-1 py-2 rounded-lg bg-[#6366f1] text-white text-sm disabled:opacity-40">
            {saving ? '…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}

function TaskCard({
  task, onEdit, onDelete, isDragging = false,
}: {
  task: Task; onEdit: (t: Task) => void; onDelete: (t: Task) => void; isDragging?: boolean
}) {
  const today = new Date().toISOString().slice(0, 10)
  const overdue = task.due_date && task.due_date < today
    && task.column_id !== 'done' && task.column_id !== 'archived'

  return (
    <div className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow
      ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}`}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 dark:text-zinc-100 leading-tight">{task.title}</p>
          {task.description && (
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5 line-clamp-2">{task.description}</p>
          )}
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${PRIORITY_COLORS[task.priority]}`}>
              {PRIORITY_LABELS[task.priority]}
            </span>
            {task.due_date && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded
                ${overdue ? 'bg-red-100 text-red-500' : 'bg-gray-100 text-gray-500'}`}>
                {task.due_date}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-0.5 shrink-0">
          <button onClick={() => onEdit(task)}
            className="p-1 text-gray-300 hover:text-gray-600 rounded transition-colors">
            <Pencil size={11} />
          </button>
          <button onClick={() => onDelete(task)}
            className="p-1 text-gray-300 hover:text-red-400 rounded transition-colors">
            <Trash2 size={11} />
          </button>
        </div>
      </div>
    </div>
  )
}

function SortableTaskCard({
  task, onEdit, onDelete,
}: {
  task: Task; onEdit: (t: Task) => void; onDelete: (t: Task) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { task },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0 : 1,
  }

  return (
    <div ref={setNodeRef} style={style}>
      <div className="flex items-start gap-1.5">
        <button {...attributes} {...listeners}
          className="mt-2 text-gray-200 hover:text-gray-400 cursor-grab active:cursor-grabbing shrink-0">
          <GripVertical size={14} />
        </button>
        <div className="flex-1 min-w-0">
          <TaskCard task={task} onEdit={onEdit} onDelete={onDelete} />
        </div>
      </div>
    </div>
  )
}

function Column({
  col, tasks, onAdd, onEdit, onDelete,
}: {
  col: typeof COLUMNS[number]
  tasks: Task[]
  onAdd: (col: TaskColumn) => void
  onEdit: (t: Task) => void
  onDelete: (t: Task) => void
}) {
  const { setNodeRef, isOver } = useSortable({
    id: col.id,
    data: { isColumn: true, column_id: col.id },
  })

  return (
    <div className={`flex flex-col rounded-xl min-w-[220px] w-[220px] shrink-0 transition-all
      ${isOver ? 'ring-2 ring-[#6366f1]/30' : ''}`}
      ref={setNodeRef}>
      <div className="flex items-center gap-2 px-1 pb-2">
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${col.color}`}>
          {col.label}
        </span>
        <span className="text-xs text-gray-400 ml-auto">{tasks.length}</span>
        <button onClick={() => onAdd(col.id)}
          className="text-gray-300 hover:text-[#6366f1] transition-colors">
          <Plus size={14} />
        </button>
      </div>

      <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
        <div className={`flex flex-col gap-2 min-h-[120px] rounded-lg p-1.5 transition-colors
          ${isOver ? 'bg-[#6366f1]/5' : 'bg-gray-50/50 dark:bg-zinc-800/30'}`}>
          {tasks.map(t => (
            <SortableTaskCard key={t.id} task={t} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      </SortableContext>
    </div>
  )
}

export default function KanbanPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [defaultColumn, setDefaultColumn] = useState<TaskColumn>('todo')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  const loadTasks = useCallback(async () => {
    try {
      const data = await api<{ tasks: Task[] }>('/api/tasks')
      setTasks(data.tasks)
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadTasks() }, [loadTasks])

  const filtered = priorityFilter === 'all' ? tasks : tasks.filter(t => t.priority === priorityFilter)
  const grouped = groupByColumn(filtered)
  const activeTask = activeId ? tasks.find(t => t.id === activeId) : null

  function openAdd(col: TaskColumn) {
    setDefaultColumn(col)
    setEditingTask(null)
    setFormOpen(true)
  }

  async function saveTask(data: FormData) {
    if (editingTask) {
      const r = await api<{ task: Task }>(`/api/tasks/${editingTask.id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      setTasks(prev => prev.map(t => t.id === editingTask.id ? r.task : t))
    } else {
      const position = nextPosition(tasks.filter(t => t.column_id === data.column_id))
      const r = await api<{ task: Task }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ ...data, position }),
      })
      setTasks(prev => [...prev, r.task])
    }
    setFormOpen(false)
    setEditingTask(null)
  }

  async function deleteTask(task: Task) {
    if (!confirm(`Supprimer "${task.title}" ?`)) return
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' })
    setTasks(prev => prev.filter(t => t.id !== task.id))
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string)
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const draggedTask = tasks.find(t => t.id === active.id)
    if (!draggedTask) return
    const overData = over.data.current as { isColumn?: boolean; task?: Task } | undefined
    const targetCol: TaskColumn = overData?.isColumn
      ? (over.id as TaskColumn)
      : (overData?.task?.column_id ?? draggedTask.column_id)
    if (draggedTask.column_id !== targetCol) {
      setTasks(prev => prev.map(t =>
        t.id === draggedTask.id ? { ...t, column_id: targetCol } : t
      ))
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return

    const draggedTask = tasks.find(t => t.id === active.id)
    if (!draggedTask) return

    const overData = over.data.current as { isColumn?: boolean; task?: Task } | undefined
    const targetCol: TaskColumn = overData?.isColumn
      ? (over.id as TaskColumn)
      : (overData?.task?.column_id ?? draggedTask.column_id)

    const colTasks = tasks
      .filter(t => t.column_id === targetCol && t.id !== draggedTask.id)
      .sort((a, b) => a.position - b.position)

    let newPosition: number
    if (overData?.isColumn) {
      newPosition = nextPosition(colTasks)
    } else {
      const overIdx = colTasks.findIndex(t => t.id === over.id)
      newPosition = positionBetween(colTasks[overIdx - 1], colTasks[overIdx])
    }

    setTasks(prev => prev.map(t =>
      t.id === draggedTask.id ? { ...t, column_id: targetCol, position: newPosition } : t
    ))

    try {
      await api(`/api/tasks/${draggedTask.id}`, {
        method: 'PUT',
        body: JSON.stringify({ column_id: targetCol, position: newPosition }),
      })
    } catch {
      loadTasks()
    }
  }

  const visibleCols = showArchived ? COLUMNS : COLUMNS.filter(c => c.id !== 'archived')

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-zinc-800 shrink-0 flex-wrap gap-y-2">
        <h1 className="text-base font-semibold mr-2 text-gray-900 dark:text-zinc-50">Kanban</h1>
        <div className="flex items-center gap-1 text-xs">
          {(['all', 'low', 'medium', 'high'] as const).map(p => (
            <button key={p} onClick={() => setPriorityFilter(p)}
              className={`px-2.5 py-1 rounded-full transition-colors
                ${priorityFilter === p
                  ? 'bg-[#6366f1] text-white'
                  : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'}`}>
              {p === 'all' ? 'Tout' : PRIORITY_LABELS[p as TaskPriority]}
            </button>
          ))}
        </div>
        <button onClick={() => setShowArchived(s => !s)}
          className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full transition-colors ml-auto
            ${showArchived ? 'bg-gray-200 text-gray-700' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}>
          <ChevronDown size={11} className={showArchived ? 'rotate-180 transition-transform' : 'transition-transform'} />
          Archivés
        </button>
        <button onClick={() => openAdd('todo')}
          className="flex items-center gap-1.5 bg-[#6366f1] text-white px-3 py-1.5 rounded-lg text-xs hover:bg-[#4f46e5]">
          <Plus size={12} /> Tâche
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 mx-4 mt-3 rounded-lg">{error}</div>
      )}

      {/* Board */}
      <div className="flex-1 overflow-x-auto overflow-y-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 p-4 items-start min-h-full">
            {visibleCols.map(col => (
              <Column
                key={col.id}
                col={col}
                tasks={grouped[col.id]}
                onAdd={openAdd}
                onEdit={(t) => { setEditingTask(t); setFormOpen(true) }}
                onDelete={deleteTask}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask && (
              <div className="ml-6">
                <TaskCard task={activeTask} onEdit={() => {}} onDelete={() => {}} isDragging />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>

      {formOpen && (
        <TaskForm
          initial={editingTask ?? { column_id: defaultColumn }}
          onSave={saveTask}
          onClose={() => { setFormOpen(false); setEditingTask(null) }}
        />
      )}
    </div>
  )
}
