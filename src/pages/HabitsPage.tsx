import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Plus, Flame, ChevronDown, ChevronUp, Edit2, Bell, X, Trash2,
  Activity, Apple, Bike, BookOpen, Coffee, Code2, Dumbbell,
  Heart, Leaf, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Habit } from '../types'
import TagInput from '../components/TagInput'
import {
  calculateCurrentStreak,
  completionRate,
  lastNDays,
} from '../habits/streakUtils'

interface HabitWithLogs extends Habit {
  logs: string[]
}

type HabitFormData = {
  name: string
  frequency: 'daily' | 'weekly'
  reminder_time: string
  icon: string
  description: string
  tags: string[]
}

const PRESET_ICONS: { name: string; Icon: LucideIcon }[] = [
  { name: 'Activity', Icon: Activity },
  { name: 'Apple', Icon: Apple },
  { name: 'Bike', Icon: Bike },
  { name: 'BookOpen', Icon: BookOpen },
  { name: 'Coffee', Icon: Coffee },
  { name: 'Code2', Icon: Code2 },
  { name: 'Dumbbell', Icon: Dumbbell },
  { name: 'Flame', Icon: Flame },
  { name: 'Heart', Icon: Heart },
  { name: 'Leaf', Icon: Leaf },
  { name: 'Moon', Icon: Moon },
  { name: 'Music', Icon: Music },
  { name: 'Pencil', Icon: Pencil },
  { name: 'ShoppingCart', Icon: ShoppingCart },
  { name: 'Smile', Icon: Smile },
  { name: 'Star', Icon: Star },
  { name: 'Sun', Icon: Sun },
  { name: 'Target', Icon: Target },
  { name: 'Timer', Icon: Timer },
  { name: 'Zap', Icon: Zap },
]

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  PRESET_ICONS.map(({ name, Icon }) => [name, Icon])
)

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl p-3">
      <p className="text-xs text-gray-400 dark:text-zinc-500">{label}</p>
      <p className="text-xl font-bold text-gray-900 dark:text-zinc-50 mt-0.5">{value}</p>
      <p className="text-xs text-gray-400 dark:text-zinc-500">{sub}</p>
    </div>
  )
}

function GlobalStats({ habits, today }: { habits: HabitWithLogs[]; today: string }) {
  if (habits.length === 0) return null
  const doneToday = habits.filter(h => h.logs.includes(today)).length
  const yearStart = `${today.slice(0, 4)}-01-01`
  const yearCount = habits.reduce((sum, h) => sum + h.logs.filter(d => d >= yearStart).length, 0)

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      <StatCard label="Aujourd'hui" value={`${doneToday}/${habits.length}`} sub="complétées" />
      <StatCard label="Cette année" value={`${yearCount}`} sub="complétées au total" />
    </div>
  )
}

function BarChart({ logs, today }: { logs: string[]; today: string }) {
  const days = lastNDays(today, 30)
  const set = new Set(logs)
  return (
    <div className="flex items-end gap-0.5 h-8 mt-1">
      {days.map((d) => (
        <div
          key={d}
          title={d}
          className={`flex-1 rounded-sm ${set.has(d) ? 'bg-[#6366f1]' : 'bg-gray-100 dark:bg-zinc-700'}`}
          style={{ height: set.has(d) ? '100%' : '30%' }}
        />
      ))}
    </div>
  )
}

function MonthCalendar({ logs, today }: { logs: string[]; today: string }) {
  const set = new Set(logs)
  const [year, month] = today.split('-').map(Number)
  const rawFirstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const firstDay = (rawFirstDay + 6) % 7 // Monday=0, Sunday=6
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('fr-FR', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  })
  const cells: (number | null)[] = Array(firstDay).fill(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  return (
    <div className="mt-2">
      <p className="text-xs text-gray-400 dark:text-zinc-500 capitalize mb-2">{monthName}</p>
      <div className="grid grid-cols-7 gap-0.5 text-[10px] text-center">
        {['Lu','Ma','Me','Je','Ve','Sa','Di'].map((l, i) => (
          <span key={i} className="text-gray-300 dark:text-zinc-600 pb-1">{l}</span>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <span key={`e${i}`} />
          const ds = `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`
          const done = set.has(ds)
          const isToday = ds === today
          return (
            <span key={ds} className={`rounded aspect-square flex items-center justify-center
              ${done ? 'bg-[#6366f1] text-white' : isToday ? 'border border-[#6366f1] text-[#6366f1]' : 'text-gray-400 dark:text-zinc-600'}`}>
              {d}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function YearGrid({ logs, today }: { logs: string[]; today: string }) {
  const set = new Set(logs)
  const start = new Date(today + 'T00:00:00Z')
  start.setUTCDate(start.getUTCDate() - 52 * 7)
  start.setUTCDate(start.getUTCDate() - start.getUTCDay())

  const weeks: (string | null)[][] = []
  for (let w = 0; w < 53; w++) {
    const week: (string | null)[] = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setUTCDate(start.getUTCDate() + w * 7 + d)
      const ds = date.toISOString().slice(0, 10)
      week.push(ds <= today ? ds : null)
    }
    weeks.push(week)
  }

  return (
    <div className="mt-2">
      <p className="text-xs text-gray-400 dark:text-zinc-500 mb-2">12 derniers mois</p>
      <div className="flex gap-0.5 overflow-x-auto pb-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-0.5 shrink-0">
            {week.map((ds, di) => (
              <div
                key={di}
                title={ds ?? ''}
                className={`w-2.5 h-2.5 rounded-sm ${
                  ds === null ? 'opacity-0' :
                  set.has(ds) ? 'bg-[#6366f1]' : 'bg-gray-100 dark:bg-zinc-700'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function HabitPopover({ logs, today, onClose }: { logs: string[]; today: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  return (
    <div ref={ref} className="absolute top-full left-0 z-30 mt-1 w-72 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl shadow-xl p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">Calendrier</span>
        <button onClick={onClose} className="text-gray-300 dark:text-zinc-600 hover:text-gray-500 dark:hover:text-zinc-400">
          <X size={14} />
        </button>
      </div>
      <MonthCalendar logs={logs} today={today} />
    </div>
  )
}

function HabitForm({
  initial, onSave, onClose, onDeleteRequest,
}: {
  initial?: Partial<HabitWithLogs>
  onSave: (data: HabitFormData) => Promise<void>
  onClose: () => void
  onDeleteRequest?: () => void
}) {
  const [form, setForm] = useState<HabitFormData>({
    name: initial?.name ?? '',
    frequency: (initial?.frequency as 'daily' | 'weekly') ?? 'daily',
    reminder_time: initial?.reminder_time ?? '',
    icon: initial?.icon ?? '',
    description: initial?.description ?? '',
    tags: initial?.tags ?? [],
  })
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!form.name.trim()) return
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-end md:items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-zinc-900 rounded-xl w-full max-w-md p-5 shadow-xl">
        <h2 className="font-semibold text-base mb-4 text-gray-900 dark:text-zinc-50">
          {initial?.id ? "Modifier l'habitude" : 'Nouvelle habitude'}
        </h2>
        <div className="flex flex-col gap-3">
          <input
            autoFocus
            placeholder="Nom de l'habitude"
            value={form.name}
            onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />

          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 resize-none"
          />

          <TagInput tags={form.tags} onChange={(tags) => setForm(f => ({ ...f, tags }))} />

          <div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1.5">Icône</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setForm(f => ({ ...f, icon: '' }))}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs transition-colors ${
                  form.icon === ''
                    ? 'border-[#6366f1] bg-[#6366f1]/10 text-[#6366f1]'
                    : 'border-gray-200 dark:border-zinc-700 text-gray-400 hover:border-gray-300 dark:hover:border-zinc-600'
                }`}
              >—</button>
              {PRESET_ICONS.map(({ name, Icon }) => (
                <button
                  key={name}
                  onClick={() => setForm(f => ({ ...f, icon: name }))}
                  title={name}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                    form.icon === name
                      ? 'border-[#6366f1] bg-[#6366f1]/10 text-[#6366f1]'
                      : 'border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:border-gray-300 dark:hover:border-zinc-600'
                  }`}
                >
                  <Icon size={14} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            {(['daily', 'weekly'] as const).map((freq) => (
              <button key={freq}
                onClick={() => setForm(f => ({ ...f, frequency: freq }))}
                className={`flex-1 py-1.5 rounded-lg text-sm border transition-colors
                  ${form.frequency === freq
                    ? 'border-[#6366f1] bg-[#6366f1]/5 text-[#6366f1]'
                    : 'border-gray-200 dark:border-zinc-700 text-gray-500 dark:text-zinc-400 hover:border-gray-300 dark:hover:border-zinc-600'}`}>
                {freq === 'daily' ? 'Quotidien' : 'Hebdomadaire'}
              </button>
            ))}
          </div>

          <label className="text-xs text-gray-500 dark:text-zinc-400">
            Rappel
            <input type="time" value={form.reminder_time}
              onChange={(e) => setForm(f => ({ ...f, reminder_time: e.target.value }))}
              className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100" />
          </label>
        </div>

        <div className="flex gap-2 mt-5">
          <button onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
            Annuler
          </button>
          <button disabled={!form.name.trim() || saving} onClick={handleSave}
            className="flex-1 py-2 rounded-lg bg-[#6366f1] text-white text-sm disabled:opacity-40">
            {saving ? '…' : 'Enregistrer'}
          </button>
        </div>

        {initial?.id && onDeleteRequest && (
          <button
            onClick={onDeleteRequest}
            className="w-full mt-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            <Trash2 size={13} className="inline mr-1" />
            Supprimer cette habitude
          </button>
        )}
      </div>
    </div>
  )
}

function SortableHabitCard({
  habit, today, expandedId, popoverId,
  onToggle, onEdit, onChevron, onPopoverClose,
}: {
  habit: HabitWithLogs
  today: string
  expandedId: string | null
  popoverId: string | null
  onToggle: () => void
  onEdit: () => void
  onChevron: () => void
  onPopoverClose: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }

  const done = habit.logs.includes(today)
  const streak = calculateCurrentStreak(habit.logs, today)
  const rate7 = completionRate(habit.logs, 7, today)
  const rate30 = completionRate(habit.logs, 30, today)
  const rate365 = completionRate(habit.logs, 365, today)
  const mobileExpanded = expandedId === habit.id
  const desktopOpen = popoverId === habit.id
  const HabitIcon = habit.icon ? ICON_MAP[habit.icon] : null

  return (
    <li ref={setNodeRef} style={style} {...attributes} {...listeners}
      className="relative bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl cursor-grab active:cursor-grabbing">
      <div className="flex items-center gap-3 p-4">
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={onToggle}
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors
            ${done ? 'bg-[#6366f1] border-[#6366f1]' : 'border-gray-300 hover:border-[#6366f1]'}`}>
          {done && (
            <svg viewBox="0 0 10 8" className="w-3 h-3">
              <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" fill="none"
                strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        {HabitIcon && (
          <span className="text-[#6366f1] shrink-0"><HabitIcon size={16} /></span>
        )}

        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium truncate ${done ? 'line-through text-gray-400 dark:text-zinc-600' : 'text-gray-800 dark:text-zinc-100'}`}>
            {habit.name}
          </p>
          {habit.description && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{habit.description}</p>
          )}
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            {streak > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-orange-500">
                <Flame size={11} />{streak}j
              </span>
            )}
            <span className="text-xs text-gray-400 dark:text-zinc-500">7j: {rate7}%</span>
            <span className="text-xs text-gray-400 dark:text-zinc-500">30j: {rate30}%</span>
            <span className="text-xs text-gray-400 dark:text-zinc-500">1an: {rate365}%</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={onEdit}
            className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            <Edit2 size={13} />
          </button>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={onChevron}
            className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            {(mobileExpanded || desktopOpen) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Mobile: inline expand */}
      {mobileExpanded && (
        <div className="md:hidden px-4 pb-4 border-t border-gray-50 dark:border-zinc-800 pt-3">
          <p className="text-xs text-gray-400 dark:text-zinc-500 mb-1">30 derniers jours</p>
          <BarChart logs={habit.logs} today={today} />
          <MonthCalendar logs={habit.logs} today={today} />
          <YearGrid logs={habit.logs} today={today} />
        </div>
      )}

      {/* Desktop: popover below card */}
      {desktopOpen && (
        <div className="hidden md:block">
          <HabitPopover logs={habit.logs} today={today} onClose={onPopoverClose} />
        </div>
      )}
    </li>
  )
}

export default function HabitsPage() {
  const [searchParams] = useSearchParams()
  const tagFilter = searchParams.get('tag') ?? ''
  const navigate = useNavigate()
  const [today, setToday] = useState(() => todayUTC())
  const [habits, setHabits] = useState<HabitWithLogs[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<HabitWithLogs | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [popoverId, setPopoverId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<HabitWithLogs | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const deleteDialogRef = useRef<HTMLDialogElement>(null)
  const notifTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  )

  useEffect(() => {
    const id = setInterval(() => setToday(todayUTC()), 60_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!contextMenu) return
    function close() { setContextMenu(null) }
    function handleKey(e: KeyboardEvent) { if (e.key === 'Escape') setContextMenu(null) }
    document.addEventListener('click', close)
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', handleKey) }
  }, [contextMenu])

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    if (!window.matchMedia('(pointer: fine)').matches) return
    setContextMenu({ x: e.clientX, y: e.clientY })
  }

  const loadHabits = useCallback(async () => {
    try {
      const data = await api<{ habits: HabitWithLogs[] }>('/api/habits')
      setHabits(data.habits)
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadHabits() }, [loadHabits])

  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const timers = notifTimers.current
    timers.forEach(clearTimeout)
    timers.clear()
    const now = new Date()
    habits.forEach((h) => {
      if (!h.reminder_time) return
      const [hh, mm] = h.reminder_time.split(':').map(Number)
      const next = new Date()
      next.setHours(hh, mm, 0, 0)
      if (next <= now) next.setDate(next.getDate() + 1)
      const t = setTimeout(() => {
        new Notification(`Habitude : ${h.name}`, { body: "C'est l'heure !" })
      }, next.getTime() - now.getTime())
      timers.set(h.id, t)
    })
    return () => timers.forEach(clearTimeout)
  }, [habits])

  async function requestNotifPermission() {
    if ('Notification' in window) await Notification.requestPermission()
  }

  async function toggleToday(habit: HabitWithLogs) {
    const done = habit.logs.includes(today)
    setHabits(prev => prev.map(h =>
      h.id !== habit.id ? h : {
        ...h,
        logs: done ? h.logs.filter(d => d !== today) : [...h.logs, today],
      }
    ))
    try {
      if (done) {
        await api(`/api/habits/${habit.id}/logs/${today}`, { method: 'DELETE' })
      } else {
        await api(`/api/habits/${habit.id}/logs`, {
          method: 'POST', body: JSON.stringify({ date: today }),
        })
      }
    } catch { loadHabits() }
  }

  async function saveHabit(data: HabitFormData) {
    if (editingHabit) {
      const r = await api<{ habit: Habit }>(`/api/habits/${editingHabit.id}`, {
        method: 'PUT', body: JSON.stringify(data),
      })
      setHabits(prev => prev.map(h => h.id === editingHabit.id ? { ...h, ...r.habit } : h))
    } else {
      const r = await api<{ habit: Habit }>('/api/habits', {
        method: 'POST', body: JSON.stringify(data),
      })
      setHabits(prev => [...prev, { ...r.habit, logs: [] }])
    }
    setFormOpen(false)
    setEditingHabit(null)
  }

  function requestDelete(habit: HabitWithLogs) {
    setDeleteTarget(habit)
    deleteDialogRef.current?.showModal()
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    deleteDialogRef.current?.close()
    await api(`/api/habits/${deleteTarget.id}`, { method: 'DELETE' })
    setHabits(prev => prev.filter(h => h.id !== deleteTarget.id))
    setFormOpen(false)
    setEditingHabit(null)
    setDeleteTarget(null)
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = habits.findIndex(h => h.id === active.id)
    const newIndex = habits.findIndex(h => h.id === over.id)
    const reordered = [...habits]
    const [moved] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, moved)
    setHabits(reordered)
    try {
      await api('/api/habits/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ ids: reordered.map(h => h.id) }),
      })
    } catch { loadHabits() }
  }

  function handleChevron(id: string) {
    if (window.innerWidth >= 768) {
      setPopoverId(prev => prev === id ? null : id)
      setExpandedId(null)
    } else {
      setExpandedId(prev => prev === id ? null : id)
      setPopoverId(null)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  const doneCount = habits.filter(h => h.logs.includes(today)).length

  return (
    <div className="p-4 md:p-6 pb-24 md:pb-6 max-w-2xl mx-auto" onContextMenu={handleContextMenu}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-zinc-50">Habitudes</h1>
          <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
            {doneCount}/{habits.length} aujourd'hui
          </p>
        </div>
        <div className="flex gap-2 items-center">
          {'Notification' in window && Notification.permission === 'default' && (
            <button onClick={requestNotifPermission} title="Activer les rappels"
              className="p-2 rounded-lg text-gray-400 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-[#6366f1]">
              <Bell size={16} />
            </button>
          )}
          <button
            onClick={() => { setEditingHabit(null); setFormOpen(true) }}
            className="flex items-center gap-1.5 bg-[#6366f1] text-white px-3 py-1.5 rounded-lg text-sm hover:bg-[#4f46e5]">
            <Plus size={14} /> Ajouter
          </button>
        </div>
      </div>

      {tagFilter && (
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs text-gray-500 dark:text-zinc-400">Filtré par tag :</span>
          <span className="flex items-center gap-1 text-xs bg-[#6366f1]/10 text-[#6366f1] px-2 py-0.5 rounded-full">
            #{tagFilter}
            <button onClick={() => navigate('/habits')} className="opacity-60 hover:opacity-100 leading-none ml-0.5">
              <X size={10} />
            </button>
          </span>
        </div>
      )}

      <GlobalStats habits={habits} today={today} />

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{error}</div>
      )}

      {habits.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-sm">Aucune habitude pour l'instant.</p>
          <p className="text-xs mt-1">Commence par en créer une !</p>
        </div>
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <SortableContext items={habits.map(h => h.id)} strategy={verticalListSortingStrategy}>
            <ul className="flex flex-col gap-3">
              {habits.filter(h => !tagFilter || h.tags.includes(tagFilter)).map((habit) => (
                <SortableHabitCard
                  key={habit.id}
                  habit={habit}
                  today={today}
                  expandedId={expandedId}
                  popoverId={popoverId}
                  onToggle={() => toggleToday(habit)}
                  onEdit={() => { setEditingHabit(habit); setFormOpen(true) }}
                  onChevron={() => handleChevron(habit.id)}
                  onPopoverClose={() => setPopoverId(null)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {formOpen && (
        <HabitForm
          initial={editingHabit ?? undefined}
          onSave={saveHabit}
          onClose={() => { setFormOpen(false); setEditingHabit(null) }}
          onDeleteRequest={editingHabit ? () => requestDelete(editingHabit) : undefined}
        />
      )}

      {contextMenu && (
        <div style={{ position: 'fixed', top: contextMenu.y, left: contextMenu.x }}
          className="z-50 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-lg shadow-xl py-1 min-w-[160px]">
          <button
            className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
            onClick={() => { setEditingHabit(null); setFormOpen(true); setContextMenu(null) }}>
            Nouvelle habitude
          </button>
        </div>
      )}

      <dialog ref={deleteDialogRef}
        className="rounded-xl p-6 w-80 shadow-xl bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-50 backdrop:bg-black/40">
        <h3 className="font-semibold mb-2">Supprimer cette habitude ?</h3>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mb-5">Cette action est irréversible.</p>
        <div className="flex gap-2">
          <button
            onClick={() => deleteDialogRef.current?.close()}
            className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
            Annuler
          </button>
          <button
            onClick={confirmDelete}
            className="flex-1 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">
            Supprimer
          </button>
        </div>
      </dialog>
    </div>
  )
}
