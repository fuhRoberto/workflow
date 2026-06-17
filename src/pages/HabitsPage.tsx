import { useState, useEffect, useCallback, useRef } from 'react'
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  type DragStartEvent, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Plus, Flame, ChevronDown, ChevronUp, Edit2, Bell, Trash2, GripVertical,
  ChevronLeft, ChevronRight,
  Activity, Apple, Bike, BookOpen, Coffee, Code2, Dumbbell,
  Heart, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Habit } from '../types'
import {
  calculateCurrentStreak,
  completionRate,
} from '../habits/streakUtils'

type HabitLog = { date: string; count: number }

interface HabitWithLogs extends Habit {
  logs: HabitLog[]
}

type HabitFormData = {
  name: string
  frequency: 'daily' | 'weekly'
  reminder_time: string
  icon: string
  description: string
  target_count: number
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

const MONTH_NAMES = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']
const DAY_NAMES = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

function getLogCount(logs: HabitLog[], date: string): number {
  return logs.find(l => l.date === date)?.count ?? 0
}

function isCompleted(logs: HabitLog[], date: string, targetCount: number): boolean {
  return getLogCount(logs, date) >= targetCount
}

function datesCompleted(logs: HabitLog[], targetCount: number): string[] {
  return logs.filter(l => l.count >= targetCount).map(l => l.date)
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
  const doneToday = habits.filter(h => isCompleted(h.logs, today, h.target_count ?? 1)).length
  const yearStart = `${today.slice(0, 4)}-01-01`
  const yearCount = habits.reduce((sum, h) =>
    sum + h.logs.filter(l => l.date >= yearStart && l.count >= (h.target_count ?? 1)).length, 0)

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
  )
}

function HabitCalendar({
  habit, today, onSetCount,
}: {
  habit: HabitWithLogs
  today: string
  onSetCount: (date: string, count: number) => void
}) {
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(today + 'T00:00:00Z')
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() }
  })

  const { year, month } = viewDate
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDOW = new Date(year, month, 1).getDay()
  const startOffset = (firstDOW + 6) % 7
  const targetCount = habit.target_count ?? 1

  const days: (string | null)[] = []
  for (let i = 0; i < startOffset; i++) days.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }

  const todayYear = parseInt(today.slice(0, 4))
  const todayMonth = parseInt(today.slice(5, 7)) - 1
  const canGoNext = year < todayYear || (year === todayYear && month < todayMonth)

  function navigate(delta: -1 | 1) {
    setViewDate(v => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  return (
    <div className="px-3 pb-3 pt-2 border-t border-gray-100 dark:border-zinc-800">
      <div className="grid grid-cols-7 mb-1">
        {DAY_NAMES.map(d => (
          <div key={d} className="text-center text-[10px] text-gray-400 dark:text-zinc-500 py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((ds, i) => {
          if (!ds) return <div key={i} />
          const isPast = ds <= today
          const isToday = ds === today
          const count = getLogCount(habit.logs, ds)
          const done = count >= targetCount
          const partial = count > 0 && count < targetCount

          return (
            <button
              key={ds}
              disabled={!isPast}
              onClick={() => {
                if (done) {
                  onSetCount(ds, 0)
                } else if (targetCount > 1) {
                  onSetCount(ds, count + 1)
                } else {
                  onSetCount(ds, 1)
                }
              }}
              className={[
                'aspect-square rounded-lg flex items-center justify-center text-xs font-medium transition-colors',
                isToday ? 'ring-2 ring-[#6366f1] ring-offset-1 dark:ring-offset-zinc-900' : '',
                done
                  ? 'bg-[#6366f1] text-white'
                  : partial
                  ? 'bg-[#6366f1]/25 text-[#6366f1] dark:text-[#818cf8]'
                  : isPast
                  ? 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'
                  : 'text-gray-300 dark:text-zinc-700 cursor-default',
              ].join(' ')}
            >
              {parseInt(ds.slice(-2), 10)}
            </button>
          )
        })}
      </div>
      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-gray-500 dark:text-zinc-400 font-medium">
          {MONTH_NAMES[month]} {year}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => navigate(-1)}
            className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors">
            <ChevronLeft size={12} />
          </button>
          <button
            onClick={() => setViewDate({ year: todayYear, month: todayMonth })}
            className="text-[10px] text-gray-400 dark:text-zinc-500 px-2 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors">
            Auj.
          </button>
          <button
            onClick={() => navigate(1)}
            disabled={!canGoNext}
            className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <ChevronRight size={12} />
          </button>
        </div>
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
    target_count: initial?.target_count ?? 1,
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
      <div className="bg-white dark:bg-zinc-900 rounded-xl w-full max-w-md p-5 shadow-xl max-h-[90dvh] overflow-y-auto">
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

          <div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1.5">Objectif / jour</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={99}
                value={form.target_count}
                onChange={(e) => setForm(f => ({ ...f, target_count: Math.max(1, parseInt(e.target.value) || 1) }))}
                className="w-20 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
              <span className="text-xs text-gray-400 dark:text-zinc-500">
                {form.target_count === 1 ? 'fois (checkbox simple)' : 'fois (compteur +/−)'}
              </span>
            </div>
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
  onToggle, onSetCount, onEdit, onCalendar,
}: {
  habit: HabitWithLogs
  today: string
  expandedId: string | null
  onToggle: () => void
  onSetCount: (date: string, count: number) => void
  onEdit: () => void
  onCalendar: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0 : 1 }

  const targetCount = habit.target_count ?? 1
  const todayCount = getLogCount(habit.logs, today)
  const done = todayCount >= targetCount
  const calendarExpanded = expandedId === habit.id
  const HabitIcon = habit.icon ? ICON_MAP[habit.icon] : null
  const completed = datesCompleted(habit.logs, targetCount)
  const streak = calculateCurrentStreak(completed, today)
  const rate30 = completionRate(completed, 30, today)

  return (
    <li ref={setNodeRef} style={style} {...attributes}
      className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl overflow-hidden select-none">
      <div className="flex items-center gap-2.5 p-3">
        <div {...listeners}
          className="touch-none cursor-grab active:cursor-grabbing text-gray-300 dark:text-zinc-600 hover:text-gray-400 dark:hover:text-zinc-500 shrink-0">
          <GripVertical size={14} />
        </div>

        <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
          {HabitIcon
            ? <HabitIcon size={20} className="text-[#6366f1]" />
            : <span className="text-base font-bold text-gray-400 dark:text-zinc-500">{habit.name.slice(0, 1).toUpperCase()}</span>
          }
        </div>

        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold truncate ${done ? 'text-gray-400 dark:text-zinc-500' : 'text-gray-900 dark:text-zinc-100'}`}>
            {habit.name}
          </p>
          {habit.description && (
            <p className="text-xs text-gray-400 dark:text-zinc-500 truncate">{habit.description}</p>
          )}
          <div className="flex items-center gap-2 mt-0.5">
            {streak > 0 && (
              <span className="flex items-center gap-0.5 text-[10px] text-orange-500">
                <Flame size={10} />{streak}j
              </span>
            )}
            <span className="text-[10px] text-gray-400 dark:text-zinc-500">30j: {rate30}%</span>
          </div>
        </div>

        {targetCount > 1 ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onPointerDown={e => e.stopPropagation()}
              onClick={() => onSetCount(today, Math.max(0, todayCount - 1))}
              className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors text-sm font-medium">
              −
            </button>
            <span className={`text-xs font-semibold min-w-[40px] text-center ${done ? 'text-[#6366f1]' : 'text-gray-500 dark:text-zinc-400'}`}>
              {todayCount}/{targetCount}
            </span>
            <button
              onPointerDown={e => e.stopPropagation()}
              onClick={() => onSetCount(today, todayCount + 1)}
              className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors text-sm font-medium">
              +
            </button>
          </div>
        ) : (
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={onToggle}
            aria-label={done ? 'Marquer non fait' : 'Marquer fait'}
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors border-2 ${
              done
                ? 'bg-[#6366f1] border-[#6366f1]'
                : 'bg-transparent border-gray-200 dark:border-zinc-700 hover:border-[#6366f1]'
            }`}>
            {done && (
              <svg viewBox="0 0 10 8" className="w-4 h-4">
                <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        )}

        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={onEdit}
          aria-label="Modifier l'habitude"
          className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors shrink-0">
          <Edit2 size={13} />
        </button>
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={onCalendar}
          className="p-1.5 text-gray-300 hover:text-gray-600 dark:hover:text-zinc-400 rounded transition-colors shrink-0">
          {calendarExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      <div className="px-3 pb-3">
        <YearGrid logs={completed} today={today} />
      </div>

      {calendarExpanded && (
        <HabitCalendar
          habit={habit}
          today={today}
          onSetCount={onSetCount}
        />
      )}
    </li>
  )
}

export default function HabitsPage() {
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

  async function setHabitCount(habit: HabitWithLogs, date: string, count: number) {
    const clamped = Math.max(0, count)
    setHabits(prev => prev.map(h => h.id !== habit.id ? h : {
      ...h,
      logs: clamped === 0
        ? h.logs.filter(l => l.date !== date)
        : [...h.logs.filter(l => l.date !== date), { date, count: clamped }],
    }))
    try {
      if (clamped === 0) {
        await api(`/api/habits/${habit.id}/logs/${date}`, { method: 'DELETE' })
      } else {
        await api(`/api/habits/${habit.id}/logs`, {
          method: 'POST',
          body: JSON.stringify({ date, count: clamped }),
        })
      }
    } catch { loadHabits() }
  }

  async function toggleToday(habit: HabitWithLogs) {
    const targetCount = habit.target_count ?? 1
    const done = isCompleted(habit.logs, today, targetCount)
    await setHabitCount(habit, today, done ? 0 : targetCount)
  }

  async function saveHabit(data: HabitFormData) {
    if (editingHabit) {
      const r = await api<{ habit: Habit }>(`/api/habits/${editingHabit.id}`, {
        method: 'PUT', body: JSON.stringify({ ...data, tags: [] }),
      })
      setHabits(prev => prev.map(h => h.id === editingHabit.id ? { ...h, ...r.habit } : h))
    } else {
      const r = await api<{ habit: Habit }>('/api/habits', {
        method: 'POST', body: JSON.stringify({ ...data, tags: [] }),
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

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  return (
    <div className="min-h-full" onContextMenu={handleContextMenu}>
      <div className="p-4 md:p-6 pb-24 md:pb-6 max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-zinc-50">Habitudes</h1>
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
              const activeHabit = activeId ? habits.find(h => h.id === activeId) : null
              return (
                <>
                  <SortableContext items={habits.map(h => h.id)} strategy={verticalListSortingStrategy}>
                    <ul className="flex flex-col gap-3">
                      {habits.map((habit) => (
                        <SortableHabitCard
                          key={habit.id}
                          habit={habit}
                          today={today}
                          expandedId={expandedId}
                          onToggle={() => toggleToday(habit)}
                          onSetCount={(date, count) => setHabitCount(habit, date, count)}
                          onEdit={() => { setEditingHabit(habit); setFormOpen(true) }}
                          onCalendar={() => setExpandedId(prev => prev === habit.id ? null : habit.id)}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                  <DragOverlay>
                    {activeHabit && (
                      <li className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-xl shadow-lg opacity-90 list-none">
                        <div className="flex items-center gap-3 p-3">
                          <GripVertical size={14} className="text-gray-300 dark:text-zinc-600" />
                          <span className="text-sm font-semibold text-gray-800 dark:text-zinc-100">{activeHabit.name}</span>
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
