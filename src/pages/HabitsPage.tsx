import { useState, useEffect, useCallback, useRef } from 'react'
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors,
  type DragStartEvent, type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, useSortable, verticalListSortingStrategy, rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Plus, Flame, Edit2, Trash2, X, Tag, Check, ChevronDown,
  ChevronLeft, ChevronRight,
  Activity, Apple, Bed, Bike, BookOpen, Brain, Coffee, Code2, Droplets, Dumbbell,
  Eye, Heart, Leaf, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Utensils, Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Habit, HabitCategory } from '../types'
import { calculateCurrentStreak, previousDay } from '../habits/streakUtils'

type HabitLog = { date: string; count: number }
type HabitWithLogs = Habit & { logs: HabitLog[] }
type HabitFormData = {
  name: string
  frequency: 'daily' | 'weekly'
  icon: string
  description: string
  target_count: number
  category_id: string
}

const CATEGORY_COLORS = [
  '#6b7280','#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#8b5cf6',
]

const RING_RADIUS = 19
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const ICON_MAP: Record<string, LucideIcon> = {
  Activity, Apple, Bed, Bike, BookOpen, Brain, Coffee, Code2, Droplets, Dumbbell,
  Eye, Heart, Leaf, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Utensils, Zap,
}

const PRESET_ICONS = Object.entries(ICON_MAP).map(([name, Icon]) => ({ name, Icon }))

const MONTH_NAMES_LONG = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre',
]

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

function isDesktop(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
}

function getLogCount(logs: HabitLog[], date: string): number {
  return logs.find(l => l.date === date)?.count ?? 0
}

function datesCompleted(logs: HabitLog[], targetCount: number): string[] {
  return logs.filter(l => l.count >= targetCount).map(l => l.date)
}

function weekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const dow = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - dow)
  return d.toISOString().slice(0, 10)
}

function weeklyStreak(logs: HabitLog[], targetCount: number, today: string): number {
  const weekTotals: Record<string, number> = {}
  for (const l of logs.filter(l => l.count > 0)) {
    const ws = weekStart(l.date)
    weekTotals[ws] = (weekTotals[ws] ?? 0) + 1
  }
  const completedWeeks = new Set(
    Object.entries(weekTotals).filter(([, total]) => total >= targetCount).map(([ws]) => ws)
  )
  const d = new Date(today + 'T00:00:00Z')
  const dow = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - dow)
  let streak = 0
  while (completedWeeks.has(d.toISOString().slice(0, 10))) {
    streak++
    d.setUTCDate(d.getUTCDate() - 7)
  }
  return streak
}

function liveStreak(completed: string[], today: string): number {
  const set = new Set(completed)
  if (set.has(today)) return calculateCurrentStreak(completed, today)
  return calculateCurrentStreak(completed, previousDay(today))
}

function liveWeeklyStreak(logs: HabitLog[], targetCount: number, today: string): number {
  const curWeek = weekStart(today)
  const curWeekTotal = logs.filter(l => l.count > 0 && weekStart(l.date) === curWeek).length
  const hasCurrentWeek = curWeekTotal >= targetCount
  if (hasCurrentWeek) return weeklyStreak(logs, targetCount, today)
  const prevWeek = new Date(curWeek + 'T00:00:00Z')
  prevWeek.setUTCDate(prevWeek.getUTCDate() - 7)
  return weeklyStreak(logs, targetCount, prevWeek.toISOString().slice(0, 10))
}

function yearCompletionRate(logs: HabitLog[], targetCount: number, today: string, frequency: string = 'daily'): number {
  if (frequency === 'weekly') {
    const end = new Date(today + 'T00:00:00Z')
    const endDow = (end.getUTCDay() + 6) % 7
    end.setUTCDate(end.getUTCDate() - endDow)
    const weekTotals: Record<string, number> = {}
    for (const l of logs.filter(l => l.count > 0)) {
      const ws = weekStart(l.date)
      weekTotals[ws] = (weekTotals[ws] ?? 0) + 1
    }
    const completedWeeks = new Set(
      Object.entries(weekTotals).filter(([, total]) => total >= targetCount).map(([ws]) => ws)
    )
    let done = 0
    const cur = new Date(end)
    for (let i = 0; i < 52; i++) {
      if (completedWeeks.has(cur.toISOString().slice(0, 10))) done++
      cur.setUTCDate(cur.getUTCDate() - 7)
    }
    return Math.round(done / 52 * 100)
  }
  const end = new Date(today + 'T00:00:00Z')
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - 364)
  let completed = 0
  const cur = new Date(start)
  while (cur <= end) {
    if (getLogCount(logs, cur.toISOString().slice(0, 10)) >= targetCount) completed++
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  return Math.round(completed / 365 * 100)
}

function gridCellColor(count: number, targetCount: number): string {
  if (count === 0) return 'bg-zinc-700'
  if (targetCount <= 1) return 'bg-[#6366f1]'
  const ratio = Math.min(count / targetCount, 1)
  if (ratio >= 1)    return 'bg-[#6366f1]'
  if (ratio >= 0.75) return 'bg-[#6366f1]/80'
  if (ratio >= 0.5)  return 'bg-[#6366f1]/60'
  if (ratio >= 0.25) return 'bg-[#6366f1]/40'
  return 'bg-[#6366f1]/20'
}

function YearGrid({ logs, targetCount, today, weeks = 53 }: { logs: HabitLog[]; targetCount: number; today: string; weeks?: number }) {
  const end = new Date(today + 'T00:00:00Z')
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - weeks * 7 + 1)
  const dow = (start.getUTCDay() + 6) % 7
  start.setUTCDate(start.getUTCDate() - dow)

  const days: { date: string; count: number }[] = []
  const cur = new Date(start)
  while (cur <= end) {
    const ds = cur.toISOString().slice(0, 10)
    days.push({ date: ds, count: getLogCount(logs, ds) })
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  while (days.length % 7 !== 0) {
    days.push({ date: cur.toISOString().slice(0, 10), count: 0 })
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  const numWeeks = days.length / 7

  return (
    <div className="w-full">
      <div style={{
        display: 'grid',
        gridTemplateRows: 'repeat(7, 1fr)',
        gridAutoColumns: '1fr',
        gridAutoFlow: 'column',
        aspectRatio: `${numWeeks} / 7`,
        gap: '2px',
      }}>
        {days.map(({ date, count }) => (
          <div
            key={date}
            title={`${date}: ${count}/${targetCount}`}
            className={`rounded-[2px] ${
              date > today ? 'opacity-0' : gridCellColor(count, targetCount)
            }`}
          />
        ))}
      </div>
    </div>
  )
}

function WeekGrid({ logs, targetCount, today }: { logs: HabitLog[]; targetCount: number; today: string }) {
  const end = new Date(today + 'T00:00:00Z')
  const endDow = (end.getUTCDay() + 6) % 7
  end.setUTCDate(end.getUTCDate() - endDow)

  const weekTotals: Record<string, number> = {}
  for (const l of logs.filter(l => l.count > 0)) {
    const ws = weekStart(l.date)
    weekTotals[ws] = (weekTotals[ws] ?? 0) + 1
  }
  const weeks: { ws: string; count: number }[] = []
  for (let i = 51; i >= 0; i--) {
    const d = new Date(end)
    d.setUTCDate(d.getUTCDate() - i * 7)
    const ws = d.toISOString().slice(0, 10)
    weeks.push({ ws, count: weekTotals[ws] ?? 0 })
  }

  return (
    <div className="w-full">
      <div style={{
        display: 'grid',
        gridTemplateRows: 'repeat(4, 1fr)',
        gridAutoColumns: '1fr',
        gridAutoFlow: 'column',
        aspectRatio: '13 / 4',
        gap: '2px',
      }}>
        {weeks.map(({ ws, count }) => (
          <div
            key={ws}
            title={ws}
            className={`rounded-[2px] ${gridCellColor(count, targetCount)}`}
          />
        ))}
      </div>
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
  const targetCount = habit.target_count ?? 1
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(today + 'T00:00:00')
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const { year, month } = viewDate

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDOW = (new Date(year, month, 1).getDay() + 6) % 7

  function navigate(delta: -1 | 1) {
    setViewDate(v => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  function handleDayClick(ds: string) {
    if (ds > today) return
    const cur = getLogCount(habit.logs, ds)
    if (targetCount === 1 || habit.frequency === 'weekly') {
      onSetCount(ds, cur >= 1 ? 0 : 1)
    } else {
      onSetCount(ds, cur >= targetCount ? 0 : cur + 1)
    }
  }

  const cells: (string | null)[] = []
  for (let i = 0; i < firstDOW; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }

  return (
    <div className="px-5 pb-5">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => navigate(-1)}
          className="p-1 rounded-lg hover:bg-zinc-800 text-gray-400 transition-colors">
          <ChevronLeft size={14} />
        </button>
        <span className="text-sm font-medium text-zinc-200">
          {MONTH_NAMES_LONG[month]} {year}
        </span>
        <button onClick={() => navigate(1)}
          className="p-1 rounded-lg hover:bg-zinc-800 text-gray-400 transition-colors">
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {['L','M','M','J','V','S','D'].map((d, i) => (
          <div key={i} className="text-center text-[9px] text-zinc-500 py-0.5">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((ds, i) => {
          if (ds === null) return <div key={i} />
          const count = getLogCount(habit.logs, ds)
          const done = habit.frequency === 'weekly' ? count >= 1 : count >= targetCount
          const isPast = ds < today
          const isFuture = ds > today
          const isToday = ds === today

          return (
            <button
              key={ds}
              onClick={() => handleDayClick(ds)}
              disabled={isFuture}
              className={[
                'aspect-square rounded-[10px] flex flex-col items-center justify-center text-[10px] gap-0.5 transition-colors',
                isFuture ? 'opacity-20 cursor-default' :
                done ? 'bg-[#6366f1] text-white' :
                targetCount > 1 && count > 0 ? gridCellColor(count, targetCount) + ' text-white' :
                isToday ? 'ring-[1.5px] ring-inset ring-[#818cf8] text-[#a5b4fc] hover:bg-[#6366f1]/10' :
                isPast ? 'text-zinc-400 hover:bg-zinc-800' :
                'text-zinc-600 opacity-60 cursor-default',
              ].join(' ')}
            >
              <span>{new Date(ds + 'T00:00:00').getDate()}</span>
              {targetCount > 1 && count > 0 && !done && (
                <span className="text-[8px] opacity-80">{count}/{targetCount}</span>
              )}
            </button>
          )
        })}
      </div>

    </div>
  )
}

function HabitDetailModal({
  habit, today, onClose, onEdit, onSetCount,
}: {
  habit: HabitWithLogs
  today: string
  onClose: () => void
  onEdit: () => void
  onSetCount: (date: string, count: number) => void
}) {
  const targetCount = habit.target_count ?? 1
  const completed = datesCompleted(habit.logs, targetCount)
  const streak = habit.frequency === 'weekly'
    ? liveWeeklyStreak(habit.logs, targetCount, today)
    : liveStreak(completed, today)
  const HabitIcon = habit.icon ? ICON_MAP[habit.icon] : null

  return (
    <div
      className="fixed inset-0 bg-black/55 backdrop-blur-md flex items-end md:items-center justify-center z-50 modal-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[rgba(28,28,34,.78)] backdrop-blur-[32px] backdrop-saturate-[1.8] rounded-t-[28px] md:rounded-[28px] border border-white/[.14] w-full max-w-lg shadow-2xl max-h-[92dvh] overflow-y-auto modal-sheet">
        <div className="flex items-start gap-3 p-5 pb-3">
          <div className="w-[52px] h-[52px] rounded-[18px] border border-white/8 flex items-center justify-center shrink-0" style={{ background: 'rgba(99,102,241,.16)' }}>
            {HabitIcon
              ? <HabitIcon size={24} className="text-[#a5b4fc]" />
              : <span className="text-lg font-bold text-gray-400">{habit.name.slice(0, 1).toUpperCase()}</span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#fafafa]">{habit.name}</h2>
            {habit.description && (
              <p className="text-sm text-zinc-500 mt-0.5">{habit.description}</p>
            )}
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="text-[11px] text-[#8b8b93] font-semibold bg-white/6 px-2 py-[3px] rounded-full">
                {habit.frequency === 'daily' ? 'Quotidien' : 'Hebdomadaire'}
              </span>
              {targetCount > 1 && (
                <span className="text-[11px] text-[#8b8b93] font-semibold bg-white/6 px-2 py-[3px] rounded-full">{targetCount}×/{habit.frequency === 'weekly' ? 'semaine' : 'jour'}</span>
              )}
              {streak > 0 && (
                <span className="flex items-center gap-[3px] text-xs text-[#fb923c] font-bold">
                  <Flame size={12} />{streak}{habit.frequency === 'weekly' ? 's' : 'j'}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={onEdit}
              className="wf-btn p-2 rounded-[10px] bg-white/6 border border-white/[.07] text-[#c7c7cf] transition-transform">
              <Edit2 size={14} />
            </button>
            <button onClick={onClose}
              className="wf-btn p-2 rounded-[10px] bg-white/6 border border-white/[.07] text-[#c7c7cf] transition-transform">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="px-5 pb-3">
          {habit.frequency === 'weekly'
            ? <WeekGrid logs={habit.logs} targetCount={targetCount} today={today} />
            : <YearGrid logs={habit.logs} targetCount={targetCount} today={today} />
          }
        </div>

        <HabitCalendar habit={habit} today={today} onSetCount={onSetCount} />

        <div className="flex justify-end px-5 pb-4">
          <span className="text-xs text-zinc-500">
            {habit.frequency === 'weekly' ? '52 semaines' : '365j'} : {yearCompletionRate(habit.logs, targetCount, today, habit.frequency ?? 'daily')}%
          </span>
        </div>
      </div>
    </div>
  )
}

function CategorySelectField({
  value, categories, onChange,
}: {
  value: string
  categories: HabitCategory[]
  onChange: (v: string) => void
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

  const current = categories.find(c => c.id === value)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 border border-white/[.09] rounded-xl px-[13px] py-2.5 text-sm bg-white/[.04] text-[#f4f4f5] outline-none transition-colors"
      >
        {current
          ? <><span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: current.color }} />{current.name}</>
          : <span className="text-zinc-500">Sans catégorie</span>
        }
        <ChevronDown size={12} className={`text-gray-400 ml-auto transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="dropdown-in absolute top-full left-0 right-0 mt-1 bg-[#1c1c22] border border-white/[.09] rounded-xl shadow-lg z-20 overflow-hidden">
          <button
            type="button"
            onClick={() => { onChange(''); setOpen(false) }}
            className={`w-full text-left px-3 py-2.5 text-sm hover:bg-white/6 flex items-center justify-between transition-colors
              ${value === '' ? 'text-[#6366f1]' : 'text-zinc-200'}`}
          >
            Sans catégorie
            {value === '' && <Check size={12} />}
          </button>
          {categories.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => { onChange(c.id); setOpen(false) }}
              className={`w-full text-left px-3 py-2.5 text-sm hover:bg-white/6 flex items-center gap-2 transition-colors
                ${c.id === value ? 'text-[#6366f1]' : 'text-zinc-200'}`}
            >
              <span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: c.color }} />
              <span className="flex-1">{c.name}</span>
              {c.id === value && <Check size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function HabitForm({
  initial, onSave, onClose, onDeleteRequest, categories,
}: {
  initial?: HabitWithLogs
  onSave: (data: HabitFormData) => Promise<void>
  onClose: () => void
  onDeleteRequest?: () => void
  categories: HabitCategory[]
}) {
  const [form, setForm] = useState<HabitFormData>({
    name:         initial?.name ?? '',
    frequency:    (initial?.frequency === 'weekly' ? 'weekly' : 'daily'),
    icon:         initial?.icon ?? '',
    description:  initial?.description ?? '',
    target_count: initial?.target_count ?? 1,
    category_id:  initial?.category_id ?? '',
  })
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!form.name.trim()) return
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  const fieldClass = "border border-white/[.09] rounded-xl px-[13px] py-2.5 text-sm outline-none focus:border-[#6366f1] bg-white/[.04] text-[#f4f4f5]"

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-end md:items-center justify-center z-[60] modal-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-[rgba(28,28,34,.78)] backdrop-blur-[32px] backdrop-saturate-[1.8] rounded-t-[28px] md:rounded-[28px] border border-white/[.14] w-full max-w-md p-5 shadow-xl max-h-[90dvh] overflow-y-auto modal-sheet">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#fafafa]">
            {initial ? "Modifier l'habitude" : 'Nouvelle habitude'}
          </h2>
          <button onClick={onClose} className="wf-btn bg-white/6 rounded-[9px] p-[7px] text-[#c7c7cf] transition-transform">
            <X size={14} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <input autoFocus={isDesktop()} placeholder="Nom de l'habitude"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && handleSave()}
            className={fieldClass}
          />
          <textarea placeholder="Description"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            className={`${fieldClass} resize-none`}
          />

          {categories.length > 0 && (
            <CategorySelectField
              value={form.category_id}
              categories={categories}
              onChange={v => setForm(f => ({ ...f, category_id: v }))}
            />
          )}

          <div>
            <p className="text-[11px] text-[#8b8b93] font-semibold uppercase tracking-[.04em] mb-2">Icône</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {PRESET_ICONS.map(({ name, Icon }) => (
                <button key={name} type="button"
                  onClick={() => setForm(f => ({ ...f, icon: f.icon === name ? '' : name }))}
                  className={`wf-btn p-[9px] rounded-[11px] transition-transform ${
                    form.icon === name
                      ? 'bg-[#6366f1] text-white'
                      : 'bg-white/5 text-[#a1a1aa]'
                  }`}>
                  <Icon size={16} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] text-[#8b8b93] font-semibold uppercase tracking-[.04em] mb-1.5">Fréquence</p>
              <div className="flex rounded-[11px] bg-white/5 border border-white/8 overflow-hidden p-[3px]">
                {(['daily', 'weekly'] as const).map(f => (
                  <button key={f} type="button"
                    onClick={() => setForm(fd => ({ ...fd, frequency: f }))}
                    className={`flex-1 py-[7px] rounded-[9px] text-[10px] font-bold transition-colors ${
                      form.frequency === f
                        ? 'bg-[#6366f1] text-white'
                        : 'text-[#a1a1aa]'
                    }`}>
                    {f === 'daily' ? 'Quotidien' : 'Hebdomadaire'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] text-[#8b8b93] font-semibold uppercase tracking-[.04em] mb-1.5">{form.frequency === 'weekly' ? 'Objectif / semaine' : 'Objectif / jour'}</p>
              <div className={`flex items-center gap-2 ${fieldClass} py-[6px]`}>
                <button type="button"
                  onClick={() => setForm(f => ({ ...f, target_count: Math.max(1, f.target_count - 1) }))}
                  className="text-gray-400 hover:text-zinc-200 text-lg leading-none">−</button>
                <span className="flex-1 text-center text-sm font-semibold text-[#f4f4f5]">{form.target_count}</span>
                <button type="button"
                  onClick={() => setForm(f => ({ ...f, target_count: Math.min(f.frequency === 'weekly' ? 7 : Infinity, f.target_count + 1) }))}
                  disabled={form.frequency === 'weekly' && form.target_count >= 7}
                  className="text-gray-400 hover:text-zinc-200 text-lg leading-none disabled:opacity-30">+</button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-5">
          <button onClick={onClose}
            className="wf-btn flex-1 py-3 rounded-[13px] border border-white/10 bg-white/[.04] text-sm font-semibold text-[#a1a1aa] transition-transform">
            Annuler
          </button>
          <button disabled={!form.name.trim() || saving} onClick={handleSave}
            className="wf-btn flex-1 py-3 rounded-[13px] bg-[#6366f1] text-white text-sm font-bold shadow-[0_2px_6px_rgba(0,0,0,.4)] disabled:opacity-40 transition-transform">
            {saving ? '…' : 'Enregistrer'}
          </button>
        </div>

        {initial && onDeleteRequest && (
          <button onClick={onDeleteRequest}
            className="w-full mt-3 py-2.5 rounded-[10px] text-[13.5px] font-semibold text-[#f87171] transition-colors">
            <Trash2 size={13} className="inline mr-1" />
            Supprimer l'habitude
          </button>
        )}
      </div>
    </div>
  )
}

function SortableHabitCard({
  habit, today, onSetCount, onCardClick, categoryColor, isJustAdded, isExiting,
}: {
  habit: HabitWithLogs
  today: string
  onSetCount: (habitId: string, date: string, count: number) => void
  onCardClick: () => void
  categoryColor?: string
  isJustAdded?: boolean
  isExiting?: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: habit.id,
    data: { habit },
  })
  const targetCount = habit.target_count ?? 1
  const todayCount = getLogCount(habit.logs, today)
  const curWeek = weekStart(today)
  const curWeekTotal = habit.logs.filter(l => l.count > 0 && weekStart(l.date) === curWeek).length
  const done = habit.frequency === 'weekly' ? curWeekTotal >= targetCount : todayCount >= targetCount
  const completed = datesCompleted(habit.logs, targetCount)
  const streak = habit.frequency === 'weekly'
    ? liveWeeklyStreak(habit.logs, targetCount, today)
    : liveStreak(completed, today)
  const HabitIcon = habit.icon ? ICON_MAP[habit.icon] : null
  const [animKey, setAnimKey] = useState(0)
  const firstCount = useRef(true)
  useEffect(() => {
    if (firstCount.current) { firstCount.current = false; return }
    setAnimKey(k => k + 1)
  }, [todayCount])

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0 : 1,
  }

  const progressVal = habit.frequency === 'weekly' ? curWeekTotal : todayCount
  const ringPct = targetCount > 0 ? Math.min(progressVal / targetCount, 1) : 1

  return (
    <li
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onCardClick}
      data-habit-id={habit.id}
      className={`wf-card bg-[#15151a] border border-white/8 rounded-[18px] p-3.5 select-none touch-pan-y cursor-grab ${isJustAdded ? 'card-enter' : ''} ${isExiting ? 'card-exit' : ''}`}
    >
      <div className="flex items-center gap-3 mb-2">

        <div className="relative w-[46px] h-[46px] shrink-0">
          <svg width="46" height="46" viewBox="0 0 46 46" className="absolute inset-0 -rotate-90">
            <circle cx="23" cy="23" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
            <circle cx="23" cy="23" r={RING_RADIUS} fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE - RING_CIRCUMFERENCE * ringPct}
              style={{ transition: 'stroke-dashoffset .5s cubic-bezier(.16,1,.3,1)' }}
            />
          </svg>
          <div
            className="absolute inset-[5px] rounded-full flex items-center justify-center"
            style={{ background: done ? 'rgba(99,102,241,.16)' : 'rgba(255,255,255,.05)' }}
          >
            {HabitIcon
              ? <HabitIcon size={18} className={done ? 'text-[#a5b4fc]' : 'text-[#8b8b93]'} />
              : <span className="text-sm font-bold text-gray-400">{habit.name.slice(0, 1).toUpperCase()}</span>
            }
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            {categoryColor && <span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: categoryColor }} />}
            <p className="text-[15.5px] font-[650] text-[#f5f5f7] truncate">{habit.name}</p>
          </div>
          {streak > 0 && (
            <p className="text-xs text-[#fb923c] flex items-center gap-0.5 mt-0.5">
              <Flame size={10} />{streak}{habit.frequency === 'weekly' ? 's' : 'j'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
          {habit.frequency === 'weekly' ? (
            <div className="flex items-center gap-1">
              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); onSetCount(habit.id, today, 0) }}
                disabled={todayCount === 0}
                className="wf-btn w-[26px] h-[26px] rounded-[9px] bg-white/6 border border-white/[.07] text-[#a1a1aa] flex items-center justify-center text-base disabled:opacity-30 transition-transform">
                −
              </button>
              <div className={`w-[38px] h-[26px] rounded-[9px] flex items-center justify-center text-xs font-medium ${
                done ? 'bg-[#6366f1] text-white' : 'bg-white/6 text-[#d4d4d8]'
              }`}>
                {curWeekTotal}/{targetCount}
              </div>
              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); onSetCount(habit.id, today, 1) }}
                disabled={todayCount >= 1}
                className="wf-btn w-[26px] h-[26px] rounded-[9px] bg-white/6 border border-white/[.07] text-[#a1a1aa] flex items-center justify-center text-base disabled:opacity-30 transition-transform">
                +
              </button>
            </div>
          ) : targetCount > 1 ? (
            <div className="flex items-center gap-1">
              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); onSetCount(habit.id, today, Math.max(0, todayCount - 1)) }}
                disabled={todayCount === 0}
                className="wf-btn w-[26px] h-[26px] rounded-[9px] bg-white/6 border border-white/[.07] text-[#a1a1aa] flex items-center justify-center text-base disabled:opacity-30 transition-transform">
                −
              </button>
              <div
                key={animKey}
                className={`${animKey > 0 ? 'count-pop ' : ''}w-[38px] h-[26px] rounded-[9px] flex items-center justify-center text-xs font-medium ${
                  done ? 'bg-[#6366f1] text-white' : 'bg-white/6 text-[#d4d4d8]'
                }`}
              >
                {todayCount}/{targetCount}
              </div>
              <button
                onPointerDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); onSetCount(habit.id, today, todayCount + 1) }}
                disabled={done}
                className="wf-btn w-[26px] h-[26px] rounded-[9px] bg-white/6 border border-white/[.07] text-[#a1a1aa] flex items-center justify-center text-base disabled:opacity-30 transition-transform">
                +
              </button>
            </div>
          ) : (
            <button
              onPointerDown={e => e.stopPropagation()}
              onClick={e => { e.stopPropagation(); onSetCount(habit.id, today, todayCount >= 1 ? 0 : 1) }}
              className={`wf-btn w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                done ? 'bg-[#6366f1]' : 'border-2 border-white/[.14]'
              }`}>
              {done && (
                <svg viewBox="0 0 10 8" className="w-3 h-3">
                  <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="mt-2">
        <YearGrid logs={habit.logs} targetCount={habit.frequency === 'weekly' ? 1 : targetCount} today={today} weeks={26} />
      </div>
    </li>
  )
}

function SortableCategoryItem({
  cat, editingId, editName, editColor,
  onStartEdit, onChangeName, onChangeColor, onKeyDown, onBlur, onRequestDelete,
}: {
  cat: HabitCategory
  editingId: string | null
  editName: string
  editColor: string
  onStartEdit: (id: string, name: string, color: string) => void
  onChangeName: (name: string) => void
  onChangeColor: (color: string) => void
  onKeyDown: (e: React.KeyboardEvent, id: string) => void
  onBlur: (id: string) => void
  onRequestDelete: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id })
  const isEditing = editingId === cat.id
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
      className="flex items-start gap-2 py-1.5 px-2 rounded-lg hover:bg-zinc-800 group select-none touch-pan-y cursor-grab active:cursor-grabbing"
    >
      <span
        className="w-3 h-3 rounded-full flex-none mt-1"
        style={{ backgroundColor: isEditing ? (editColor || cat.color) : cat.color }}
      />
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <>
            <input
              autoFocus
              value={editName}
              onPointerDown={e => e.stopPropagation()}
              onChange={e => onChangeName(e.target.value)}
              onKeyDown={e => onKeyDown(e, cat.id)}
              onBlur={() => onBlur(cat.id)}
              className="w-full text-sm bg-transparent outline-none border-b border-[#6366f1] text-zinc-100"
            />
            <div className="flex gap-1.5 mt-1.5 flex-wrap">
              {CATEGORY_COLORS.map(color => (
                <button key={color} type="button"
                  onPointerDown={e => e.stopPropagation()}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => onChangeColor(color)}
                  className={`w-4 h-4 rounded-full flex-none transition-transform ${editColor === color ? 'scale-125 ring-2 ring-offset-1 ring-gray-400' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </>
        ) : (
          <span className="text-sm text-zinc-100">{cat.name}</span>
        )}
      </div>
      {!isEditing && (
        <>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={() => onStartEdit(cat.id, cat.name, cat.color)}
            className="md:opacity-0 md:group-hover:opacity-100 p-1 text-gray-400 hover:text-zinc-300 transition-opacity">
            <Edit2 size={12} />
          </button>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={() => onRequestDelete(cat.id)}
            className="md:opacity-0 md:group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-opacity">
            <Trash2 size={12} />
          </button>
        </>
      )}
    </li>
  )
}

function CategoryManager({
  categories, habits, onClose, onCreated, onUpdated, onDeleted, onReordered,
}: {
  categories: HabitCategory[]
  habits: HabitWithLogs[]
  onClose: () => void
  onCreated: (cat: HabitCategory) => void
  onUpdated: (cat: HabitCategory) => void
  onDeleted: (id: string) => void
  onReordered: (cats: HabitCategory[]) => void
}) {
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(CATEGORY_COLORS[1])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [localCats, setLocalCats] = useState<HabitCategory[]>(categories)
  const [catError, setCatError] = useState<string | null>(null)
  const catSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 10 } })
  )

  async function handleCreate() {
    if (!newName.trim()) return
    setSaving(true)
    try {
      const cat = await api<HabitCategory>('/api/habit-categories', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), color: newColor }),
      })
      onCreated(cat)
      setLocalCats(prev => [...prev, cat])
      setNewName('')
    } catch (e) {
      setCatError(String(e))
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(id: string) {
    if (!editName.trim()) return
    try {
      const cat = await api<HabitCategory>(`/api/habit-categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editName.trim(), color: editColor || undefined }),
      })
      onUpdated(cat)
      setLocalCats(prev => prev.map(c => c.id === id ? cat : c))
      setEditingId(null)
      setEditColor('')
    } catch (e) {
      setCatError(String(e))
    }
  }

  async function requestDelete(id: string) {
    const count = habits.filter(h => h.category_id === id).length
    if (count >= 2) {
      setConfirmDeleteId(id)
    } else {
      await handleDelete(id)
    }
  }

  async function handleDelete(id: string) {
    try {
      await api(`/api/habit-categories/${id}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      setLocalCats(prev => prev.filter(c => c.id !== id))
      onDeleted(id)
    } catch (e) {
      setConfirmDeleteId(null)
      setCatError(String(e))
    }
  }

  async function handleCatDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const fromIdx = localCats.findIndex(c => c.id === active.id)
    const toIdx = localCats.findIndex(c => c.id === over.id)
    if (fromIdx === -1 || toIdx === -1) return
    const reordered = [...localCats]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)
    setLocalCats(reordered)
    onReordered(reordered)
    try {
      await api('/api/habit-categories/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ ids: reordered.map(c => c.id) }),
      })
    } catch (e) {
      setLocalCats(categories)
      onReordered(categories)
      setCatError(String(e))
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-[60] p-4 modal-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-[#16161c] rounded-[22px] w-full max-w-sm p-5 shadow-[0_12px_32px_rgba(0,0,0,.4)] max-h-[80dvh] flex flex-col modal-centered">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold tracking-[-0.01em] text-[#fafafa]">Catégories</h2>
          <button onClick={onClose} className="wf-btn bg-white/6 rounded-[9px] p-[7px] text-[#c7c7cf] transition-transform"><X size={14} /></button>
        </div>

        {catError && (
          <div className="bg-red-50 text-red-600 text-xs p-2 mb-3 rounded-lg">{catError}</div>
        )}

        <div className="flex-1 overflow-y-auto">
          {localCats.length === 0 && (
            <p className="text-sm text-zinc-500 text-center py-4">Aucune catégorie</p>
          )}
          <DndContext sensors={catSensors} onDragEnd={handleCatDragEnd}>
            <SortableContext items={localCats.map(c => c.id)} strategy={verticalListSortingStrategy}>
              <ul className="flex flex-col gap-1 mb-4">
                {localCats.map(cat => (
                  <SortableCategoryItem
                    key={cat.id}
                    cat={cat}
                    editingId={editingId}
                    editName={editName}
                    editColor={editColor}
                    onStartEdit={(id, name, color) => { setEditingId(id); setEditName(name); setEditColor(color) }}
                    onChangeName={setEditName}
                    onChangeColor={setEditColor}
                    onKeyDown={(e, id) => {
                      if (e.key === 'Enter') handleUpdate(id)
                      if (e.key === 'Escape') { setEditingId(null); setEditColor('') }
                    }}
                    onBlur={id => handleUpdate(id)}
                    onRequestDelete={requestDelete}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </div>

        <div className="border-t border-white/[.07] pt-4 mt-2">
          <p className="text-[11px] text-[#8b8b93] font-semibold uppercase tracking-[.04em] mb-2">Nouvelle catégorie</p>
          <div className="flex gap-2 mb-2">
            {CATEGORY_COLORS.map(color => (
              <button key={color} type="button"
                onClick={() => setNewColor(color)}
                className={`w-5 h-5 rounded-full flex-none transition-transform ${newColor === color ? 'scale-125 ring-2 ring-offset-1 ring-gray-400' : ''}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <input
              placeholder="Nom"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              className="flex-1 border border-white/[.09] rounded-xl px-[13px] py-2.5 text-sm outline-none focus:border-[#6366f1] bg-white/[.04] text-[#f4f4f5]"
            />
            <button
              disabled={!newName.trim() || saving}
              onClick={handleCreate}
              className="wf-btn px-3.5 py-2.5 bg-[#6366f1] text-white rounded-xl text-sm shadow-[0_2px_6px_rgba(0,0,0,.4)] disabled:opacity-40 transition-transform">
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>

      {confirmDeleteId && (
        <div className="absolute inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-10 rounded-[22px]">
          <div className="bg-[#16161c] rounded-[20px] p-6 w-72 shadow-[0_12px_32px_rgba(0,0,0,.4)]">
            <h3 className="text-[16px] font-bold tracking-[-0.01em] text-[#fafafa] mb-2">Supprimer la catégorie ?</h3>
            <p className="text-[13.5px] text-[#8b8b93] mb-5">
              {habits.filter(h => h.category_id === confirmDeleteId).length} habitudes utilisent cette catégorie.
            </p>
            <div className="flex gap-2.5">
              <button onClick={() => setConfirmDeleteId(null)}
                className="wf-btn flex-1 py-2.5 rounded-xl border border-white/10 text-sm font-semibold text-[#a1a1aa] transition-transform">
                Annuler
              </button>
              <button onClick={() => handleDelete(confirmDeleteId)}
                className="wf-btn flex-1 py-2.5 rounded-xl bg-[#ef4444] text-white text-sm font-bold transition-transform">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<HabitWithLogs[]>([])
  const habitsRef = useRef<HabitWithLogs[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<HabitWithLogs | null>(null)
  const [detailHabit, setDetailHabit] = useState<HabitWithLogs | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [deleteHabitTarget, setDeleteHabitTarget] = useState<HabitWithLogs | null>(null)
  const [habitContextMenu, setHabitContextMenu] = useState<{ x: number; y: number; targetHabitId?: string } | null>(null)
  const [categories, setCategories] = useState<HabitCategory[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [showCategoryManager, setShowCategoryManager] = useState(false)
  const [justAddedId, setJustAddedId] = useState<string | null>(null)
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set())
  const today = todayUTC()

  useEffect(() => {
    if (!habitContextMenu) return
    function close() { setHabitContextMenu(null) }
    function handleKey(e: KeyboardEvent) { if (e.key === 'Escape') setHabitContextMenu(null) }
    document.addEventListener('click', close)
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', handleKey) }
  }, [habitContextMenu])

  useEffect(() => { habitsRef.current = habits }, [habits])

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 10 } })
  )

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

  const loadCategories = useCallback(async () => {
    try {
      const data = await api<HabitCategory[]>('/api/habit-categories')
      setCategories(data)
    } catch {
      // non-fatal — categories are optional
    }
  }, [])

  useEffect(() => { loadHabits(); loadCategories() }, [loadHabits, loadCategories])

  async function setHabitCount(habitId: string, date: string, count: number) {
    const updateLogs = (logs: HabitLog[]) => {
      if (count === 0) return logs.filter(l => l.date !== date)
      return logs.some(l => l.date === date)
        ? logs.map(l => l.date === date ? { ...l, count } : l)
        : [...logs, { date, count }]
    }

    setHabits(prev => prev.map(h =>
      h.id === habitId ? { ...h, logs: updateLogs(h.logs) } : h
    ))
    setDetailHabit(prev => prev?.id === habitId ? { ...prev, logs: updateLogs(prev.logs) } : prev)

    try {
      if (count === 0) {
        await api(`/api/habits/${habitId}/logs/${date}`, { method: 'DELETE' })
      } else {
        await api(`/api/habits/${habitId}/logs`, {
          method: 'POST',
          body: JSON.stringify({ date, count }),
        })
      }
    } catch {
      loadHabits()
    }
  }

  async function saveHabit(data: HabitFormData) {
    try {
      if (editingHabit) {
        const r = await api<{ habit: Habit }>(`/api/habits/${editingHabit.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...data, tags: [], category_id: data.category_id || null }),
        })
        setHabits(prev => prev.map(h => h.id === editingHabit.id ? { ...r.habit, logs: h.logs } : h))
        setDetailHabit(prev => prev?.id === editingHabit.id ? { ...r.habit, logs: prev.logs } : prev)
      } else {
        const position = habits.length > 0 ? Math.min(...habits.map(h => h.position)) - 1000 : 0
        const r = await api<{ habit: Habit }>('/api/habits', {
          method: 'POST',
          body: JSON.stringify({ ...data, tags: [], position, category_id: data.category_id || null }),
        })
        setHabits(prev => [...prev, { ...r.habit, logs: [] }])
        setJustAddedId(r.habit.id)
        setTimeout(() => setJustAddedId(id => id === r.habit.id ? null : id), 220)
      }
      setFormOpen(false)
      setEditingHabit(null)
    } catch (e) {
      setError(String(e))
    }
  }

  function requestDeleteHabit(habit: HabitWithLogs) {
    setDeleteHabitTarget(habit)
    setFormOpen(false)
    setEditingHabit(null)
  }

  async function confirmDeleteHabit() {
    const target = deleteHabitTarget
    if (!target) return
    setDeleteHabitTarget(null)
    setDetailHabit(null)
    setExitingIds(prev => new Set(prev).add(target.id))
    setTimeout(async () => {
      setHabits(prev => prev.filter(h => h.id !== target.id))
      try {
        await api(`/api/habits/${target.id}`, { method: 'DELETE' })
      } catch {
        loadHabits()
      } finally {
        setExitingIds(prev => {
          const next = new Set(prev)
          next.delete(target.id)
          return next
        })
      }
    }, 180)
  }

  function handleHabitContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    if (!window.matchMedia('(pointer: fine)').matches) return
    const habitEl = (e.target as HTMLElement).closest('[data-habit-id]')
    const targetHabitId = habitEl?.getAttribute('data-habit-id') ?? undefined
    setHabitContextMenu({ x: e.clientX, y: e.clientY, targetHabitId })
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string)
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over || active.id === over.id) return

    const freshHabits = habitsRef.current
    const fromIdx = freshHabits.findIndex(h => h.id === active.id)
    const toIdx = freshHabits.findIndex(h => h.id === over.id)
    if (fromIdx === -1 || toIdx === -1) return

    const reordered = [...freshHabits]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)

    const updated = reordered.map((h, i) => ({ ...h, position: (i + 1) * 1000 }))
    setHabits(updated)

    try {
      await api('/api/habits/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ ids: reordered.map(h => h.id) }),
      })
    } catch {
      loadHabits()
    }
  }

  const activeHabit = activeId ? habits.find(h => h.id === activeId) : null

  const displayedHabits = habits
    .filter(h => selectedCategoryId === null || h.category_id === selectedCategoryId)
    .sort((a, b) => a.position - b.position)

  const doneTodayCount = habits.filter(h => {
    const target = h.target_count ?? 1
    if (h.frequency === 'weekly') {
      const cw = weekStart(today)
      return h.logs.filter(l => l.count > 0 && weekStart(l.date) === cw).length >= target
    }
    return getLogCount(h.logs, today) >= target
  }).length
  const habitsSubtitle = habits.length > 0 ? `${doneTodayCount}/${habits.length} complétées aujourd'hui` : 'Aucune habitude'

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="w-8 h-8 border-2 border-zinc-700 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden" onContextMenu={handleHabitContextMenu}>
      <div className="px-5 pt-3.5 pb-3 shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[30px] font-[750] tracking-[-0.03em] text-[#fafafa] m-0 leading-[1.05]">Habitudes</h1>
            <p className="text-[13px] text-[#8b8b93] mt-1 font-medium">{habitsSubtitle}</p>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <button onClick={() => setShowCategoryManager(true)}
              title="Catégories"
              className="wf-btn w-[34px] h-[34px] md:w-auto md:h-auto md:px-4 md:py-2 rounded-xl md:rounded-full bg-white/6 border border-white/8 flex items-center justify-center md:gap-1.5 transition-transform">
              <Tag size={15} className="text-[#c7c7cf]" />
              <span className="hidden md:inline text-[13px] font-semibold text-[#c7c7cf]">Catégories</span>
            </button>
            <button onClick={() => { setEditingHabit(null); setFormOpen(true) }}
              className="wf-btn w-[34px] h-[34px] md:w-auto md:h-auto md:px-4 md:py-2 rounded-xl md:rounded-full bg-[#6366f1] flex items-center justify-center md:gap-1.5 shadow-[0_1px_3px_rgba(0,0,0,.4)] transition-transform">
              <Plus size={16} strokeWidth={2.4} className="text-white" />
              <span className="hidden md:inline text-[13px] font-semibold text-white">Nouvelle habitude</span>
            </button>
          </div>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex gap-2 px-5 pb-3.5 overflow-x-auto scrollbar-none shrink-0">
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={`wf-tab flex-none px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
              selectedCategoryId === null
                ? 'bg-[#6366f1] text-white'
                : 'bg-white/[.045] border border-white/8 text-[#a8a8b0]'
            }`}>
            Toutes
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategoryId(prev => prev === cat.id ? null : cat.id)}
              className={`wf-tab flex-none flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                selectedCategoryId === cat.id
                  ? 'text-white'
                  : 'bg-white/[.045] border border-white/8 text-[#a8a8b0]'
              }`}
              style={selectedCategoryId === cat.id ? { backgroundColor: cat.color } : {}}>
              <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ backgroundColor: selectedCategoryId === cat.id ? 'rgba(255,255,255,0.8)' : cat.color }} />
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 mx-4 mt-3 rounded-lg">{error}</div>
      )}

      <div className="flex-1 overflow-y-auto p-4 pb-28 md:pb-4">
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={displayedHabits.map(h => h.id)} strategy={rectSortingStrategy}>
            <ul className="flex flex-col gap-3 max-w-xl mx-auto md:grid md:grid-cols-2 md:gap-4 md:max-w-none lg:grid-cols-3">
              {displayedHabits.map(habit => (
                <SortableHabitCard
                  key={habit.id}
                  habit={habit}
                  today={today}
                  onSetCount={setHabitCount}
                  onCardClick={() => setDetailHabit(habit)}
                  categoryColor={categories.find(c => c.id === habit.category_id)?.color}
                  isJustAdded={habit.id === justAddedId}
                  isExiting={exitingIds.has(habit.id)}
                />
              ))}
            </ul>
          </SortableContext>

          <DragOverlay>
            {activeHabit && (
              <div className="bg-[#15151a] rounded-[18px] border border-white/8 p-3 shadow-xl opacity-90">
                <p className="text-sm font-medium text-zinc-100">{activeHabit.name}</p>
              </div>
            )}
          </DragOverlay>
        </DndContext>

        {habits.length === 0 && (
          <div className="text-center py-16 text-zinc-500">
            <p className="text-sm">Aucune habitude</p>
            <p className="text-xs mt-1 opacity-60">Cliquez sur « Nouvelle » pour commencer</p>
          </div>
        )}
      </div>

      {detailHabit && (
        <HabitDetailModal
          habit={habits.find(h => h.id === detailHabit.id) ?? detailHabit}
          today={today}
          onClose={() => setDetailHabit(null)}
          onEdit={() => {
            setEditingHabit(habits.find(h => h.id === detailHabit.id) ?? detailHabit)
            setFormOpen(true)
          }}
          onSetCount={(date, count) => setHabitCount(detailHabit.id, date, count)}
        />
      )}

      {formOpen && (
        <HabitForm
          initial={editingHabit ?? undefined}
          onSave={saveHabit}
          onClose={() => { setFormOpen(false); setEditingHabit(null) }}
          onDeleteRequest={editingHabit ? () => requestDeleteHabit(editingHabit) : undefined}
          categories={categories}
        />
      )}

      {deleteHabitTarget && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[70] p-4 modal-overlay">
          <div className="bg-[#16161c] rounded-[20px] p-6 w-80 shadow-[0_12px_32px_rgba(0,0,0,.4)] text-[#fafafa] modal-centered">
            <h3 className="text-[16px] font-bold tracking-[-0.01em] mb-2">Supprimer cette habitude ?</h3>
            <p className="text-[13.5px] text-[#8b8b93] mb-5">Cette action est irréversible.</p>
            <div className="flex gap-2.5">
              <button onClick={() => setDeleteHabitTarget(null)}
                className="wf-btn flex-1 py-2.5 rounded-xl border border-white/10 text-sm font-semibold text-[#a1a1aa] transition-transform">
                Annuler
              </button>
              <button onClick={confirmDeleteHabit}
                className="wf-btn flex-1 py-2.5 rounded-xl bg-[#ef4444] text-white text-sm font-bold transition-transform">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {showCategoryManager && (
        <CategoryManager
          categories={categories}
          habits={habits}
          onClose={() => setShowCategoryManager(false)}
          onCreated={cat => setCategories(prev => [...prev, cat])}
          onUpdated={cat => setCategories(prev => prev.map(c => c.id === cat.id ? cat : c))}
          onReordered={cats => setCategories(cats)}
          onDeleted={id => {
            setCategories(prev => prev.filter(c => c.id !== id))
            if (selectedCategoryId === id) setSelectedCategoryId(null)
          }}
        />
      )}

      {habitContextMenu && (
        <div
          style={{ position: 'fixed', top: habitContextMenu.y, left: habitContextMenu.x }}
          className="z-50 bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl overflow-hidden min-w-[160px] context-menu-in">
          <button
            className="w-full text-left px-3 py-2 text-sm text-zinc-200 select-none hover:bg-zinc-800 focus:outline-none focus-visible:bg-zinc-800 transition-colors"
            onClick={() => { setEditingHabit(null); setFormOpen(true); setHabitContextMenu(null) }}>
            Nouvelle habitude
          </button>
          {habitContextMenu.targetHabitId && (() => {
            const habit = habits.find(h => h.id === habitContextMenu.targetHabitId)
            return habit ? (
              <>
                <button
                  className="w-full text-left px-3 py-2 text-sm text-zinc-200 select-none hover:bg-zinc-800 focus:outline-none focus-visible:bg-zinc-800 transition-colors"
                  onClick={() => { setEditingHabit(habit); setFormOpen(true); setHabitContextMenu(null) }}>
                  Modifier
                </button>
              </>
            ) : null
          })()}
        </div>
      )}
    </div>
  )
}
