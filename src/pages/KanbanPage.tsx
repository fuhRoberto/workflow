import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors,
  closestCorners, type DragStartEvent, type DragEndEvent, type DragOverEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Plus, Pencil, Trash2, X, ChevronDown, ChevronUp, Check, GripVertical, Clock,
  ChevronLeft, ChevronRight,
} from 'lucide-react'
import type { Task, TaskColumn, TaskPriority } from '../types'
import { groupByColumn, nextPosition, positionBetween } from '../kanban/kanbanUtils'
import TagInput, { tagColor } from '../components/TagInput'

const COLUMNS: { id: TaskColumn; label: string; color: string }[] = [
  { id: 'idea',        label: 'Idée',     color: 'bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300' },
  { id: 'todo',        label: 'À faire',  color: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' },
  { id: 'in_progress', label: 'En cours', color: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400' },
  { id: 'done',        label: 'Fait',     color: 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400' },
  { id: 'archived',   label: 'Archivé',  color: 'bg-gray-50 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500' },
]

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low:    'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400',
  medium: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-500',
  high:   'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400',
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Basse', medium: 'Moyenne', high: 'Haute',
}

const MONTH_NAMES = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre',
]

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
  tags: string[]
  subtaskDrafts?: string[]
}

function isDesktop(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
}

function SelectField<T extends string>({
  label, value, options, onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const current = options.find(o => o.value === value)

  return (
    <div ref={ref} className="relative">
      <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">{label}</p>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 outline-none hover:border-gray-300 dark:hover:border-zinc-600 transition-colors"
      >
        <span>{current?.label}</span>
        <ChevronDown size={12} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="dropdown-in absolute top-full left-0 right-0 mt-1 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg shadow-lg z-20 overflow-hidden">
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false) }}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-zinc-700 flex items-center justify-between transition-colors
                ${opt.value === value ? 'text-[#6366f1]' : 'text-gray-700 dark:text-zinc-200'}`}
            >
              {opt.label}
              {opt.value === value && <Check size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function DatePickerField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : new Date()
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [panelStyle, setPanelStyle] = useState<{ bottom: number; left: number; width: number } | null>(null)

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  function handleToggle() {
    if (!open) {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (rect) setPanelStyle({ bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width })
    }
    setOpen(o => !o)
  }

  const { year, month } = view
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDOW = (new Date(year, month, 1).getDay() + 6) % 7
  const today = new Date().toISOString().slice(0, 10)

  const cells: (number | null)[] = []
  for (let i = 0; i < firstDOW; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  function toDS(d: number) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }

  function navigate(delta: -1 | 1) {
    setView(v => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const displayValue = value
    ? new Date(value + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className="w-full flex items-center justify-between border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 outline-none hover:border-gray-300 dark:hover:border-zinc-600 transition-colors"
      >
        <span className={value ? 'text-gray-900 dark:text-zinc-100' : 'text-gray-400 dark:text-zinc-500'}>
          {displayValue || 'Choisir une date'}
        </span>
        {value ? (
          <button type="button" onClick={e => { e.stopPropagation(); onChange('') }}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 p-0.5">
            <X size={11} />
          </button>
        ) : (
          <ChevronDown size={11} className="text-gray-400" />
        )}
      </button>

      {open && panelStyle && (
        <div className="dropdown-in fixed bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-xl shadow-xl z-[200] p-3" style={panelStyle}>
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => navigate(-1)}
              className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400 transition-colors">
              <ChevronLeft size={13} />
            </button>
            <span className="text-xs font-medium text-gray-700 dark:text-zinc-200">
              {MONTH_NAMES[month]} {year}
            </span>
            <button type="button" onClick={() => navigate(1)}
              className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400 transition-colors">
              <ChevronRight size={13} />
            </button>
          </div>
          <div className="grid grid-cols-7 mb-1">
            {['L','M','M','J','V','S','D'].map((d, i) => (
              <div key={i} className="text-center text-[9px] text-gray-400 dark:text-zinc-500 py-0.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((d, i) => {
              if (d === null) return <div key={i} />
              const ds = toDS(d)
              const isSelected = ds === value
              const isToday = ds === today
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => { onChange(ds); setOpen(false) }}
                  className={[
                    'aspect-square rounded-lg flex items-center justify-center text-xs transition-colors',
                    isSelected
                      ? 'bg-[#6366f1] text-white font-medium'
                      : isToday
                      ? 'ring-1 ring-[#6366f1] text-[#6366f1] font-medium hover:bg-[#6366f1]/10'
                      : 'text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800',
                  ].join(' ')}
                >
                  {d}
                </button>
              )
            })}
          </div>
          {value && (
            <button type="button" onClick={() => { onChange(''); setOpen(false) }}
              className="w-full mt-2 text-[10px] text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors py-1">
              Effacer la date
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function TaskForm({
  initial, onSave, onClose, onDeleteRequest,
}: {
  initial?: Partial<Task>
  onSave: (data: FormData) => Promise<void>
  onClose: () => void
  onDeleteRequest?: () => void
}) {
  const [form, setForm] = useState<FormData>({
    title:       initial?.title ?? '',
    description: initial?.description ?? '',
    priority:    initial?.priority ?? 'medium',
    column_id:   initial?.column_id ?? 'todo',
    due_date:    initial?.due_date ?? '',
    tags:        initial?.tags ?? [],
  })
  const [subtaskDrafts, setSubtaskDrafts] = useState<string[]>([])
  const [subtaskInput, setSubtaskInput] = useState('')
  const [saving, setSaving] = useState(false)
  const desktop = isDesktop()

  function addSubtaskDraft(val: string) {
    const v = val.trim()
    if (v && !subtaskDrafts.includes(v)) {
      setSubtaskDrafts(prev => [...prev, v])
      setSubtaskInput('')
    }
  }

  async function handleSave() {
    if (!form.title.trim()) return
    setSaving(true)
    try { await onSave({ ...form, subtaskDrafts }) } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-end md:items-center justify-center z-50 modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-zinc-900 rounded-t-2xl md:rounded-2xl w-full max-w-md p-5 shadow-xl max-h-[90dvh] overflow-y-auto modal-sheet">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-base text-gray-900 dark:text-zinc-50">
            {initial?.id ? 'Modifier la tâche' : 'Nouvelle tâche'}
          </h2>
          <button onClick={onClose} className="text-gray-300 hover:text-gray-500 dark:hover:text-zinc-400">
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <input
            autoFocus={isDesktop()} placeholder="Titre"
            value={form.title}
            onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] resize-none bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />

          <TagInput tags={form.tags} onChange={(tags) => setForm(f => ({ ...f, tags }))} />

          <div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">Sous-tâches</p>
            {subtaskDrafts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {subtaskDrafts.map((s, i) => (
                  <span key={i} className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300">
                    {s}
                    <button type="button" onClick={() => setSubtaskDrafts(prev => prev.filter((_, j) => j !== i))} className="opacity-60 hover:opacity-100 leading-none">×</button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-1.5">
              <input
                value={subtaskInput}
                onChange={(e) => setSubtaskInput(e.target.value)}
                placeholder="Ajouter une sous-tâche…"
                className="flex-1 min-w-0 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-xs outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 placeholder-gray-300 dark:placeholder-zinc-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); addSubtaskDraft(subtaskInput) }
                  else if (e.key === 'Backspace' && !subtaskInput && subtaskDrafts.length > 0) {
                    setSubtaskDrafts(prev => prev.slice(0, -1))
                  }
                }}
              />
              <button
                type="button"
                onClick={() => addSubtaskDraft(subtaskInput)}
                className="shrink-0 px-3 py-2 rounded-lg bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 text-sm hover:bg-gray-200 dark:hover:bg-zinc-600 transition-colors">
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label="Priorité"
              value={form.priority}
              onChange={(v) => setForm(f => ({ ...f, priority: v }))}
              options={[
                { value: 'low' as TaskPriority, label: 'Basse' },
                { value: 'medium' as TaskPriority, label: 'Moyenne' },
                { value: 'high' as TaskPriority, label: 'Haute' },
              ]}
            />
            <SelectField
              label="Colonne"
              value={form.column_id}
              onChange={(v) => setForm(f => ({ ...f, column_id: v }))}
              options={COLUMNS.map(c => ({ value: c.id, label: c.label }))}
            />
          </div>

          <div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">Date limite</p>
            {desktop ? (
              <DatePickerField value={form.due_date} onChange={(v) => setForm(f => ({ ...f, due_date: v }))} />
            ) : (
              <input type="date" value={form.due_date}
                onChange={(e) => setForm(f => ({ ...f, due_date: e.target.value }))}
                className="block border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full min-w-0 appearance-none outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
            )}
          </div>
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

        {initial?.id && onDeleteRequest && (
          <button
            onClick={onDeleteRequest}
            className="w-full mt-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            <Trash2 size={13} className="inline mr-1" />
            Supprimer la tâche
          </button>
        )}
      </div>
    </div>
  )
}

function TaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, isDragging = false, dragHandleProps, isJustAdded = false, isExiting = false,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle?: (subtask: Task) => void
  onSubtaskAdd?: (parentId: string, title: string) => void
  isDragging?: boolean
  dragHandleProps?: React.HTMLAttributes<HTMLElement>
  isJustAdded?: boolean
  isExiting?: boolean
}) {
  const [subtaskExpanded, setSubtaskExpanded] = useState(false)
  const [newSubtask, setNewSubtask] = useState('')
  const today = new Date().toISOString().slice(0, 10)
  const overdue = task.due_date && task.due_date < today
    && task.column_id !== 'done' && task.column_id !== 'archived'
  const subtasks = task.subtasks ?? []
  const doneSubtasks = subtasks.filter(s => s.column_id === 'done').length

  return (
    <div data-task-id={task.id}
      className={`bg-white dark:bg-zinc-900 border rounded-lg p-3 select-none transition-shadow transition-transform duration-150 active:scale-[0.97]
        ${isDragging ? 'shadow-lg rotate-1 opacity-80' : 'shadow-sm border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700'}
        ${isJustAdded ? 'card-enter' : ''} ${isExiting ? 'card-exit' : ''}`}>
      <div className="flex items-start gap-2">
        {dragHandleProps && (
          <div {...dragHandleProps}
            className="touch-none text-gray-300 dark:text-zinc-600 hover:text-gray-500 dark:hover:text-zinc-400 shrink-0 mt-0.5">
            <GripVertical size={12} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 dark:text-zinc-100 leading-tight">{task.title}</p>
          {task.description && (
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5 break-words">{task.description}</p>
          )}
        </div>
        <div className="flex flex-col gap-0.5 shrink-0">
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={() => onEdit(task)}
            aria-label="Modifier"
            className="p-1 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            <Pencil size={11} />
          </button>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={() => onShowStats(task)}
            aria-label="Statistiques"
            className="p-1 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            <Clock size={11} />
          </button>
        </div>
      </div>
      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium whitespace-nowrap shrink-0 ${PRIORITY_COLORS[task.priority]}`}>
          {PRIORITY_LABELS[task.priority]}
        </span>
        {task.due_date && (
          <span className={`text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0
            ${overdue ? 'bg-red-100 text-red-500' : 'bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-zinc-400'}`}>
            {task.due_date}
          </span>
        )}
        {task.tags.length > 0 && (
          <span className="w-px h-3 bg-gray-200 dark:bg-zinc-700 mx-0.5 self-center shrink-0" />
        )}
        {task.tags.map(tag => (
          <span key={tag} className={`text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${tagColor(tag)}`}>
            {tag}
          </span>
        ))}
      </div>

      {subtasks.length > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-50 dark:border-zinc-800">
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={() => setSubtaskExpanded(v => !v)}
            className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 w-full transition-colors"
          >
            {subtaskExpanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            Sous-tâches ({doneSubtasks}/{subtasks.length})
          </button>

          {subtaskExpanded && (
            <div className="mt-1.5 flex flex-col gap-1">
              {subtasks.map(sub => (
                <div key={sub.id} className="flex items-center gap-2">
                  <button
                    onPointerDown={e => e.stopPropagation()}
                    onClick={() => onSubtaskToggle?.(sub)}
                    className={`w-3.5 h-3.5 rounded border-2 flex items-center justify-center shrink-0 transition-colors
                      ${sub.column_id === 'done' ? 'bg-[#6366f1] border-[#6366f1]' : 'border-gray-300 dark:border-zinc-600 hover:border-[#6366f1]'}`}
                  >
                    {sub.column_id === 'done' && (
                      <svg viewBox="0 0 10 8" className="w-2 h-2">
                        <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                  <span className={`text-xs flex-1 min-w-0 ${sub.column_id === 'done' ? 'line-through text-gray-400 dark:text-zinc-600' : 'text-gray-700 dark:text-zinc-300'}`}>
                    {sub.title}
                  </span>
                </div>
              ))}
              <div className="flex gap-1 mt-0.5">
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onPointerDown={e => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newSubtask.trim() && onSubtaskAdd) {
                      e.preventDefault()
                      onSubtaskAdd(task.id, newSubtask.trim())
                      setNewSubtask('')
                    }
                  }}
                  placeholder="Ajouter…"
                  className="flex-1 min-w-0 text-xs border border-gray-200 dark:border-zinc-700 rounded px-2 py-1 outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 placeholder-gray-300 dark:placeholder-zinc-600"
                />
                <button
                  type="button"
                  onPointerDown={e => e.stopPropagation()}
                  onClick={() => {
                    if (newSubtask.trim() && onSubtaskAdd) {
                      onSubtaskAdd(task.id, newSubtask.trim())
                      setNewSubtask('')
                    }
                  }}
                  className="shrink-0 text-xs px-2 py-1 rounded bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-600 transition-colors">
                  +
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SortableTaskCard({
  task, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId, exitingIds,
}: {
  task: Task
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
  exitingIds: Set<string>
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { task },
  })
  const desktop = isDesktop()

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0 : 1 }}
      {...attributes}
      {...(desktop ? listeners : {})}
      className="w-full"
    >
      <TaskCard
        task={task}
        onEdit={onEdit}
        onShowStats={onShowStats}
        onSubtaskToggle={onSubtaskToggle}
        onSubtaskAdd={onSubtaskAdd}
        dragHandleProps={desktop ? undefined : listeners}
        isJustAdded={task.id === justAddedId}
        isExiting={exitingIds.has(task.id)}
      />
    </div>
  )
}

function Column({
  col, tasks, onAdd, onEdit, onShowStats, onSubtaskToggle, onSubtaskAdd, justAddedId, exitingIds,
}: {
  col: typeof COLUMNS[number]
  tasks: Task[]
  onAdd: (col: TaskColumn) => void
  onEdit: (t: Task) => void
  onShowStats: (t: Task) => void
  onSubtaskToggle: (subtask: Task) => void
  onSubtaskAdd: (parentId: string, title: string) => void
  justAddedId: string | null
  exitingIds: Set<string>
}) {
  const { setNodeRef, isOver } = useSortable({
    id: col.id,
    data: { isColumn: true, column_id: col.id },
  })

  return (
    <div className={`flex flex-col rounded-xl w-full md:min-w-[260px] md:w-[260px] md:shrink-0 transition-all
      ${isOver ? 'ring-2 ring-[#6366f1]/30' : ''}`}
      ref={setNodeRef}
      data-column-id={col.id}>
      <div className="flex items-center gap-2 px-1 pb-2">
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${col.color}`}>
          {col.label}
        </span>
        <span className="text-xs text-gray-400 dark:text-zinc-500 ml-auto">{tasks.length}</span>
        <button onClick={() => onAdd(col.id)}
          aria-label={`Ajouter dans ${col.label}`}
          className="text-gray-300 hover:text-[#6366f1] transition-colors">
          <Plus size={14} />
        </button>
      </div>

      <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
        <div className={`flex flex-col gap-2 min-h-[60px] rounded-lg p-1.5 transition-colors
          ${isOver ? 'bg-[#6366f1]/5' : 'bg-gray-50/50 dark:bg-zinc-800/30'}`}>
          {tasks.map(t => (
            <SortableTaskCard
              key={t.id}
              task={t}
              onEdit={onEdit}
              onShowStats={onShowStats}
              onSubtaskToggle={onSubtaskToggle}
              onSubtaskAdd={onSubtaskAdd}
              justAddedId={justAddedId}
              exitingIds={exitingIds}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  )
}

function TimeStatsModal({ task, onClose }: { task: Task; onClose: () => void }) {
  const [stats, setStats] = useState<Record<string, number> | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api<{ stats: Record<string, number> }>(`/api/tasks/${task.id}/time-stats`)
      .then(d => { setStats(d.stats); setLoading(false) })
      .catch(() => setLoading(false))
  }, [task.id])

  function formatDuration(ms: number): string {
    const mins = Math.floor(ms / 60000)
    if (mins < 60) return `${mins}min`
    const hours = Math.floor(mins / 60)
    const rem = mins % 60
    if (hours < 24) return rem > 0 ? `${hours}h ${rem}min` : `${hours}h`
    const days = Math.floor(hours / 24)
    const hrs = hours % 24
    return hrs > 0 ? `${days}j ${hrs}h` : `${days}j`
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-zinc-900 rounded-xl w-full max-w-sm p-5 shadow-xl modal-centered">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm text-gray-900 dark:text-zinc-50">Temps par colonne</h2>
          <button onClick={onClose} className="text-gray-300 hover:text-gray-500 dark:hover:text-zinc-400"><X size={16}/></button>
        </div>
        <p className="text-xs text-gray-400 dark:text-zinc-500 mb-4 truncate">{task.title}</p>
        {loading ? (
          <p className="text-sm text-gray-400 text-center py-4">Chargement…</p>
        ) : !stats || Object.keys(stats).length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">Pas encore de données</p>
        ) : (
          <div className="flex flex-col gap-2">
            {COLUMNS.filter(c => stats[c.id] !== undefined).map(col => (
              <div key={col.id} className="flex items-center justify-between">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${col.color}`}>{col.label}</span>
                <span className="text-sm font-medium text-gray-700 dark:text-zinc-300">{formatDuration(stats[col.id])}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function KanbanPage() {
  const [searchParams] = useSearchParams()
  const [tasks, setTasks] = useState<Task[]>([])
  const tasksRef = useRef<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [defaultColumn, setDefaultColumn] = useState<TaskColumn>('todo')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [tagFilter, setTagFilter] = useState<string | null>(() => searchParams.get('tag') ?? null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const dragInitialColRef = useRef<TaskColumn | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; targetTaskId?: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [statsTask, setStatsTask] = useState<Task | null>(null)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set())

  useEffect(() => { tasksRef.current = tasks }, [tasks])

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  )

  useEffect(() => {
    if (!contextMenu) return
    function close() { setContextMenu(null) }
    function handleKey(e: KeyboardEvent) { if (e.key === 'Escape') setContextMenu(null) }
    document.addEventListener('click', close)
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', handleKey) }
  }, [contextMenu])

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

  const allTags = Array.from(new Set(tasks.flatMap(t => t.tags))).sort()

  let filtered = tasks
  if (priorityFilter !== 'all') filtered = filtered.filter(t => t.priority === priorityFilter)
  if (tagFilter) filtered = filtered.filter(t => t.tags.includes(tagFilter))
  const grouped = groupByColumn(filtered)
  const activeTask = activeId ? tasks.find(t => t.id === activeId) : null

  function openAdd(col: TaskColumn) {
    setDefaultColumn(col)
    setEditingTask(null)
    setFormOpen(true)
  }

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    if (!window.matchMedia('(pointer: fine)').matches) return
    const taskEl = (e.target as HTMLElement).closest('[data-task-id]')
    const targetTaskId = taskEl?.getAttribute('data-task-id') ?? undefined
    setContextMenu({ x: e.clientX, y: e.clientY, targetTaskId })
  }

  async function saveTask(data: FormData) {
    const { subtaskDrafts: drafts, ...taskData } = data
    try {
      if (editingTask) {
        const r = await api<{ task: Task }>(`/api/tasks/${editingTask.id}`, {
          method: 'PUT',
          body: JSON.stringify(taskData),
        })
        let updatedSubtasks = editingTask.subtasks ?? []
        if (drafts?.length) {
          const newSubs: Task[] = []
          for (const title of drafts) {
            const sr = await api<{ task: Task }>('/api/tasks', {
              method: 'POST',
              body: JSON.stringify({ title, column_id: 'todo', priority: 'medium', parent_task_id: editingTask.id, tags: [], position: 0 }),
            })
            newSubs.push(sr.task)
          }
          updatedSubtasks = [...updatedSubtasks, ...newSubs]
        }
        setTasks(prev => prev.map(t => t.id === editingTask.id ? { ...r.task, subtasks: updatedSubtasks } : t))
      } else {
        const position = nextPosition(tasks.filter(t => t.column_id === taskData.column_id))
        const r = await api<{ task: Task }>('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({ ...taskData, position }),
        })
        if (drafts?.length) {
          const subtasks: Task[] = []
          for (const title of drafts) {
            const sr = await api<{ task: Task }>('/api/tasks', {
              method: 'POST',
              body: JSON.stringify({ title, column_id: 'todo', priority: 'medium', parent_task_id: r.task.id, tags: [], position: 0 }),
            })
            subtasks.push(sr.task)
          }
          setTasks(prev => [...prev, { ...r.task, subtasks }])
        } else {
          setTasks(prev => [...prev, r.task])
        }
        setJustAddedId(r.task.id)
        setTimeout(() => setJustAddedId(id => id === r.task.id ? null : id), 220)
      }
      window.dispatchEvent(new CustomEvent('workflow-data-changed'))
      setFormOpen(false)
      setEditingTask(null)
    } catch (e) {
      setError(String(e))
    }
  }

  function requestDeleteTask(task: Task) {
    setDeleteTarget(task)
  }

  async function confirmDeleteTask() {
    const target = deleteTarget
    if (!target) return
    setDeleteTarget(null)
    setFormOpen(false)
    setEditingTask(null)
    setExitingIds(prev => new Set(prev).add(target.id))
    setTimeout(async () => {
      try {
        await api(`/api/tasks/${target.id}`, { method: 'DELETE' })
        setTasks(prev => prev.filter(t => t.id !== target.id))
        window.dispatchEvent(new CustomEvent('workflow-data-changed'))
      } catch (e) {
        setError(String(e))
      } finally {
        setExitingIds(prev => {
          const next = new Set(prev)
          next.delete(target.id)
          return next
        })
      }
    }, 180)
  }

  async function handleSubtaskToggle(subtask: Task) {
    const newCol: TaskColumn = subtask.column_id === 'done' ? 'todo' : 'done'
    try {
      const r = await api<{ task: Task }>(`/api/tasks/${subtask.id}`, {
        method: 'PUT',
        body: JSON.stringify({ column_id: newCol }),
      })
      setTasks(prev => prev.map(t => ({
        ...t,
        subtasks: t.subtasks?.map(s => s.id === subtask.id ? { ...r.task, subtasks: [] } : s),
      })))
    } catch (e) {
      setError(String(e))
    }
  }

  async function handleSubtaskAdd(parentId: string, title: string) {
    try {
      const r = await api<{ task: Task }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, column_id: 'todo', priority: 'medium', parent_task_id: parentId, tags: [] }),
      })
      setTasks(prev => prev.map(t =>
        t.id === parentId ? { ...t, subtasks: [...(t.subtasks ?? []), r.task] } : t
      ))
    } catch (e) {
      setError(String(e))
    }
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string)
    const task = tasksRef.current.find(t => t.id === event.active.id)
    dragInitialColRef.current = task?.column_id ?? null
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const draggedTask = tasksRef.current.find(t => t.id === active.id)
    if (!draggedTask) return
    const overData = over.data.current as { isColumn?: boolean; task?: Task } | undefined
    const targetCol: TaskColumn = overData?.isColumn
      ? (over.id as TaskColumn)
      : (overData?.task?.column_id ?? draggedTask.column_id)
    if (draggedTask.column_id !== targetCol) {
      const updated = tasksRef.current.map(t =>
        t.id === draggedTask.id ? { ...t, column_id: targetCol } : t
      )
      tasksRef.current = updated
      setTasks(updated)
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event

    const freshTasks = tasksRef.current
    const draggedTask = freshTasks.find(t => t.id === active.id)
    if (!draggedTask) return

    const initialCol = dragInitialColRef.current
    dragInitialColRef.current = null
    const movedColumn = initialCol !== null && draggedTask.column_id !== initialCol

    // Skip if no meaningful target AND column didn't change.
    // Note: after a cross-column move + re-render, over.id can equal active.id
    // because the dragged card now occupies the drop position. movedColumn
    // ensures we still save in that case.
    if (!movedColumn && (!over || active.id === over.id)) return

    const targetCol = draggedTask.column_id  // already updated by handleDragOver

    const colTasks = freshTasks
      .filter(t => t.column_id === targetCol && t.id !== draggedTask.id)
      .sort((a, b) => a.position - b.position)

    let newPosition: number
    if (over && over.id !== active.id) {
      const overData = over.data.current as { isColumn?: boolean } | undefined
      if (overData?.isColumn) {
        newPosition = nextPosition(colTasks)
      } else {
        const overIdx = colTasks.findIndex(t => t.id === over.id)
        const overTask = freshTasks.find(t => t.id === over.id)
        // Same-column drag: if active was above over, card goes after over (going down)
        const goingDown = !movedColumn && overTask && draggedTask.position < overTask.position
        newPosition = goingDown
          ? positionBetween(colTasks[overIdx], colTasks[overIdx + 1])
          : positionBetween(colTasks[overIdx - 1], colTasks[overIdx])
      }
    } else {
      newPosition = nextPosition(colTasks)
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

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="w-8 h-8 border-2 border-gray-200 dark:border-zinc-700 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden" onContextMenu={handleContextMenu}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-zinc-800 shrink-0">
        <h1 className="text-base font-semibold text-gray-900 dark:text-zinc-50 shrink-0">Kanban</h1>
        <div className="flex items-center gap-1 text-sm">
          {(['all', 'low', 'medium', 'high'] as const).map(p => (
            <button key={p} onClick={() => setPriorityFilter(p)}
              className={`px-2.5 py-1.5 rounded-full transition-colors
                ${priorityFilter === p
                  ? 'bg-[#6366f1] text-white'
                  : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'}`}>
              {p === 'all' ? 'Tout' : PRIORITY_LABELS[p as TaskPriority]}
            </button>
          ))}
        </div>
      </div>
      {allTags.length > 0 && (
        <div className="flex gap-1.5 px-4 py-2 overflow-x-auto scrollbar-none border-b border-gray-100 dark:border-zinc-800 shrink-0">
          {allTags.map(tag => (
            <button key={tag} onClick={() => setTagFilter(prev => prev === tag ? null : tag)}
              className={`px-2 py-0.5 rounded-full text-[11px] transition-colors border whitespace-nowrap shrink-0 ${
                tagFilter === tag
                  ? tagColor(tag) + ' border-transparent'
                  : 'border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:border-gray-300 dark:hover:border-zinc-600'
              }`}>
              {tag}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 mx-4 mt-3 rounded-lg">{error}</div>
      )}

      <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-none">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex flex-col md:flex-row gap-4 p-4 pb-24 md:pb-4 items-start min-h-full mx-auto max-w-screen-xl md:justify-center">
            {COLUMNS.map(col => (
              <Column
                key={col.id}
                col={col}
                tasks={grouped[col.id]}
                justAddedId={justAddedId}
                exitingIds={exitingIds}
                onAdd={openAdd}
                onEdit={(t) => { setEditingTask(t); setFormOpen(true) }}
                onShowStats={(t) => setStatsTask(t)}
                onSubtaskToggle={handleSubtaskToggle}
                onSubtaskAdd={handleSubtaskAdd}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask && (
              <TaskCard task={activeTask} onEdit={() => {}} onShowStats={() => {}} isDragging />
            )}
          </DragOverlay>
        </DndContext>
      </div>

      {formOpen && (
        <TaskForm
          initial={editingTask ?? { column_id: defaultColumn }}
          onSave={saveTask}
          onClose={() => { setFormOpen(false); setEditingTask(null) }}
          onDeleteRequest={editingTask ? () => requestDeleteTask(editingTask) : undefined}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-overlay">
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 w-80 shadow-xl text-gray-900 dark:text-zinc-50 modal-centered">
            <h3 className="font-semibold mb-2">Supprimer cette tâche ?</h3>
            <p className="text-sm text-gray-500 dark:text-zinc-400 mb-5">Cette action est irréversible.</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
                Annuler
              </button>
              <button onClick={confirmDeleteTask}
                className="flex-1 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {statsTask && (
        <TimeStatsModal task={statsTask} onClose={() => setStatsTask(null)} />
      )}

      {contextMenu && (
        <div
          style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x }}
          className="z-50 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-lg shadow-xl overflow-hidden min-w-[160px] context-menu-in">
          <button
            className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-zinc-200 select-none hover:bg-gray-50 dark:hover:bg-zinc-800 focus:outline-none focus-visible:bg-gray-50 dark:focus-visible:bg-zinc-800 transition-colors"
            onClick={() => { openAdd('todo'); setContextMenu(null) }}>
            Nouvelle tâche
          </button>
          {contextMenu.targetTaskId && (() => {
            const task = tasks.find(t => t.id === contextMenu.targetTaskId)
            return task ? (
              <button
                className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-zinc-200 select-none hover:bg-gray-50 dark:hover:bg-zinc-800 focus:outline-none focus-visible:bg-gray-50 dark:focus-visible:bg-zinc-800 transition-colors"
                onClick={() => { setEditingTask(task); setFormOpen(true); setContextMenu(null) }}>
                Modifier la tâche
              </button>
            ) : null
          })()}
        </div>
      )}
    </div>
  )
}
