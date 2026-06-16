import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  type DragStartEvent, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Plus, Flame, ChevronDown, ChevronUp, Edit2, Bell, X, Trash2, GripVertical,
  Activity, Apple, Bike, BookOpen, Coffee, Code2, Dumbbell,
  Heart, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Habit } from '../types'
import TagInput, { tagColor } from '../components/TagInput'
import {
  calculateCurrentStreak,
  completionRate,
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


function YearGrid({ logs, today }: { logs: string[]; today: string }) {
  const set = new Set(logs)
  const scrollRef = useRef<HTMLDivElement>(null)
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

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
  }, [])

  return (
    <div className="mt-2">
      <p className="text-xs text-gray-400 dark:text-zinc-500 mb-2">365j</p>
      <div ref={scrollRef} className="flex gap-0.5 overflow-x-scroll pb-0.5 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none' }}>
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
  habit, today, expandedId,
  onToggle, onEdit, onChevron,
}: {
  habit: HabitWithLogs
  today: string
  expandedId: string | null
  onToggle: () => void
  onEdit: () => void
  onChevron: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0 : 1 }

  const done = habit.logs.includes(today)
  const streak = calculateCurrentStreak(habit.logs, today)
  const rate7 = completionRate(habit.logs, 7, today)
  const rate30 = completionRate(habit.logs, 30, today)
  const rate365 = completionRate(habit.logs, 365, today)
  const expanded = expandedId === habit.id
  const HabitIcon = habit.icon ? ICON_MAP[habit.icon] : null

  return (
    <li ref={setNodeRef} style={style} {...attributes}
      className="relative bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl select-none">
      <div className="flex items-center gap-3 p-4">
        <div {...listeners}
          className="touch-none cursor-grab active:cursor-grabbing text-gray-300 dark:text-zinc-600 hover:text-gray-400 dark:hover:text-zinc-500 shrink-0 -ml-1">
          <GripVertical size={14} />
        </div>
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={onToggle}
          aria-label={done ? 'Marquer non fait' : 'Marquer fait'}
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
          <div className="flex items-center gap-2 mt-0.5 min-w-0 overflow-hidden">
            {streak > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-orange-500 shrink-0">
                <Flame size={11} />{streak}j
              </span>
            )}
            <span className="text-xs text-gray-400 dark:text-zinc-500 shrink-0">7j: {rate7}%</span>
            <span className="text-xs text-gray-400 dark:text-zinc-500 shrink-0">30j: {rate30}%</span>
            <span className="text-xs text-gray-400 dark:text-zinc-500 shrink-0">365j: {rate365}%</span>
          </div>
          {habit.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {habit.tags.map(tag => (
                <span key={tag} className={`text-[10px] px-1.5 py-0.5 rounded-full ${tagColor(tag)}`}>{tag}</span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={onEdit}
            aria-label="Modifier l'habitude"
            className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            <Edit2 size={13} />
          </button>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={onChevron}
            className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors">
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t border-gray-50 dark:border-zinc-800 pt-3">
          <YearGrid logs={habit.logs} today={today} />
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
  const [deleteTarget, setDeleteTarget] = useState<HabitWithLogs | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const notifTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  useEffect(() => {
    function refresh() { setToday(todayUTC()) }
    const id = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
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

  useEffect(() => { loadHabits() }, [today, loadHabits])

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
    window.dispatchEvent(new CustomEvent('workflow-data-changed'))
    setFormOpen(false)
    setEditingHabit(null)
  }

  function requestDelete(habit: HabitWithLogs) {
    setDeleteTarget(habit)
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeleteTarget(null)
    await api(`/api/habits/${target.id}`, { method: 'DELETE' })
    setHabits(prev => prev.filter(h => h.id !== target.id))
    window.dispatchEvent(new CustomEvent('workflow-data-changed'))
    setFormOpen(false)
    setEditingHabit(null)
  }

  function handleDragStart(event: DragStartEvent) {
    setExpandedId(null)
    setActiveId(event.active.id as string)
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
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
    setExpandedId(prev => prev === id ? null : id)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  const doneCount = habits.filter(h => h.logs.includes(today)).length

  return (
    <div className="min-h-full" onContextMenu={handleContextMenu}>
    <div className="p-4 md:p-6 pb-24 md:pb-6 max-w-2xl mx-auto">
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
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {(() => {
            const visibleHabits = habits.filter(h => !tagFilter || h.tags.includes(tagFilter))
            const activeHabit = activeId ? visibleHabits.find(h => h.id === activeId) : null
            return (
              <>
                <SortableContext items={visibleHabits.map(h => h.id)} strategy={verticalListSortingStrategy}>
                  <ul className="flex flex-col gap-3">
                    {visibleHabits.map((habit) => (
                      <SortableHabitCard
                        key={habit.id}
                        habit={habit}
                        today={today}
                        expandedId={expandedId}
                        onToggle={() => toggleToday(habit)}
                        onEdit={() => { setEditingHabit(habit); setFormOpen(true) }}
                        onChevron={() => handleChevron(habit.id)}
                      />
                    ))}
                  </ul>
                </SortableContext>
                <DragOverlay>
                  {activeHabit && (
                    <li className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-xl shadow-lg opacity-90 list-none">
                      <div className="flex items-center gap-3 p-4">
                        <GripVertical size={14} className="text-gray-300 dark:text-zinc-600" />
                        <span className="text-sm font-medium text-gray-800 dark:text-zinc-100">{activeHabit.name}</span>
                      </div>
                    </li>
                  )}
                </DragOverlay>
              </>
            )
          })()}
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

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 w-80 shadow-xl text-gray-900 dark:text-zinc-50">
            <h3 className="font-semibold mb-2">Supprimer cette habitude ?</h3>
            <p className="text-sm text-gray-500 dark:text-zinc-400 mb-5">Cette action est irréversible.</p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
                Annuler
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  )
}
