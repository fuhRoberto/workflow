import { useState, useEffect, useRef } from 'react'
import {
  Calendar, GripVertical, X, Plus, Clock,
  Activity, Apple, Bed, Bike, BookOpen, Brain, Coffee, Code2, Droplets, Dumbbell,
  Eye, Heart, Leaf, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Utensils, Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  DndContext, DragOverlay, type DragEndEvent, type DragStartEvent, type DragMoveEvent,
  useDraggable, useDroppable,
  MouseSensor, TouchSensor, useSensors, useSensor,
} from '@dnd-kit/core'
import type { Habit, HabitCategory, Task, TaskPriority } from '../types'

interface AgendaEvent {
  id: string
  title: string
  note?: string
  start_at: string
  duration_minutes: number
  habit_id?: string
  task_id?: string
  created_at: string
  updated_at: string
}

const HOUR_HEIGHT = 60   // 1px = 1 min
const GRID_START = 9
const GRID_END = 23
const SNAP_MIN = 15
const DEFAULT_DUR = 60
const TOTAL_HOURS = GRID_END - GRID_START
const HOURS = Array.from({ length: TOTAL_HOURS }, (_, i) => GRID_START + i)

const DEFAULT_HABIT_COLOR = '#8b5cf6'
const TASK_PRIORITY_COLOR: Record<TaskPriority, string> = {
  low: '#3b82f6', medium: '#f59e0b', high: '#ef4444',
}
const PRIORITY_ORDER: TaskPriority[] = ['high', 'medium', 'low']
const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Priorité haute', medium: 'Priorité moyenne', low: 'Priorité basse',
}

// Mirrors ICON_MAP in HabitsPage.tsx — habit.icon stores one of these key names
const ICON_MAP: Record<string, LucideIcon> = {
  Activity, Apple, Bed, Bike, BookOpen, Brain, Coffee, Code2, Droplets, Dumbbell,
  Eye, Heart, Leaf, Moon, Music, Pencil, ShoppingCart, Smile,
  Star, Sun, Target, Timer, Utensils, Zap,
}

function snapTo(val: number): number { return Math.round(val / SNAP_MIN) * SNAP_MIN }
function clamp(val: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, val)) }

function tinted(hex: string, alpha = '14'): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `${hex}${alpha}` : hex
}

function brighten(hex: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `color-mix(in srgb, ${hex} 60%, white)` : hex
}

const WEEKDAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

function currentWeekDays(): { day: number; isToday: boolean }[] {
  const now = new Date()
  const dow = (now.getDay() + 6) % 7 // Mon=0..Sun=6
  const monday = new Date(now)
  monday.setDate(now.getDate() - dow)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return { day: d.getDate(), isToday: d.toDateString() === now.toDateString() }
  })
}

function bigDateLabel(): string {
  const d = new Date()
  const weekday = d.toLocaleDateString('fr-FR', { weekday: 'long' })
  const month = d.toLocaleDateString('fr-FR', { month: 'short' })
  const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1)
  return `${cap} - ${d.getDate()} ${month} ${d.getFullYear()}`
}

function habitColor(habit: Habit | undefined, categories: HabitCategory[]): string {
  if (!habit?.category_id) return DEFAULT_HABIT_COLOR
  return categories.find(c => c.id === habit.category_id)?.color ?? DEFAULT_HABIT_COLOR
}

function eventColor(event: AgendaEvent, habits: Habit[], tasks: Task[], categories: HabitCategory[]): string {
  if (event.habit_id) return habitColor(habits.find(h => h.id === event.habit_id), categories)
  if (event.task_id) return TASK_PRIORITY_COLOR[tasks.find(t => t.id === event.task_id)?.priority ?? 'medium']
  return '#6b7280'
}

function eventIcon(event: AgendaEvent, habits: Habit[]): string | undefined {
  if (!event.habit_id) return undefined
  return habits.find(h => h.id === event.habit_id)?.icon
}

function eventDescription(event: AgendaEvent, tasks: Task[]): string | undefined {
  if (!event.task_id) return undefined
  return tasks.find(t => t.id === event.task_id)?.description
}

// Sweep-line column packing so overlapping events split width instead of stacking
function layoutEvents(events: AgendaEvent[]): { event: AgendaEvent; col: number; cols: number }[] {
  const sorted = [...events].sort((a, b) => eventTopPx(a.start_at) - eventTopPx(b.start_at))
  const placed: { event: AgendaEvent; col: number; cols: number }[] = []
  let cluster: { event: AgendaEvent; col: number; cols: number }[] = []
  let clusterEnd = -Infinity
  const colEnds: number[] = []

  function flushCluster() {
    if (cluster.length === 0) return
    const maxCols = Math.max(...cluster.map(p => p.col)) + 1
    cluster.forEach(p => { p.cols = maxCols })
    placed.push(...cluster)
    cluster = []
  }

  for (const event of sorted) {
    const start = eventTopPx(event.start_at)
    const end = start + event.duration_minutes
    if (start >= clusterEnd) {
      flushCluster()
      colEnds.length = 0
      clusterEnd = -Infinity
    }
    let col = 0
    while (colEnds[col] !== undefined && colEnds[col] > start) col++
    colEnds[col] = end
    cluster.push({ event, col, cols: 1 })
    clusterEnd = Math.max(clusterEnd, end)
  }
  flushCluster()
  return placed
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function eventTopPx(start_at: string): number {
  const d = new Date(start_at)
  return (d.getHours() - GRID_START) * HOUR_HEIGHT + d.getMinutes()
}

function minsToStartAt(date: string, totalMin: number): string {
  const h = GRID_START + Math.floor(totalMin / 60)
  const m = totalMin % 60
  return `${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

function fmtTime(start_at: string): string {
  const d = new Date(start_at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function fmtDur(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m}min`
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`
}

function fmtTimeRange(start_at: string, duration: number): string {
  const start = new Date(start_at)
  const end = new Date(start.getTime() + duration * 60000)
  return `${fmtTime(start_at)} – ${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
}

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json() as Promise<T>
}

// ─── Habit icon glyph (colored, optional) ─────────────────────────────────────

function HabitIconGlyph({ name, color, size = 12 }: { name?: string; color: string; size?: number }) {
  const Icon = name ? ICON_MAP[name] : undefined
  if (!Icon) return null
  return <Icon size={size} className="shrink-0" style={{ color }} />
}

// ─── Week strip (mobile, visual only — no navigation) ────────────────────────

function WeekStrip() {
  const days = currentWeekDays()
  return (
    <div className="md:hidden grid grid-cols-7 gap-1 px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
      {WEEKDAY_LETTERS.map((letter, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <span className="text-[10px] text-gray-400 dark:text-zinc-500">{letter}</span>
          <span className={`w-7 h-7 flex items-center justify-center rounded-full text-sm ${
            days[i].isToday
              ? 'bg-red-500 text-white font-semibold'
              : 'text-gray-700 dark:text-zinc-300'
          }`}>
            {days[i].day}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Selection banner (mobile, tap-to-place instructions) ────────────────────

function SelectionBanner({
  item, onCancel,
}: {
  item: { label: string; kind: 'habit' | 'task' }
  onCancel: () => void
}) {
  return (
    <div className="md:hidden flex items-center gap-2 px-3 py-2 bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900">
      <span className="flex-1 text-xs text-indigo-700 dark:text-indigo-300 font-medium truncate">
        Touchez un créneau pour placer « {item.label} »
      </span>
      <button
        onClick={onCancel}
        className="text-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-200 shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  )
}

// ─── Mobile picker sheet (floating "+" → bottom sheet) ────────────────────────

function SheetChip({
  label, iconName, color, onClick,
}: {
  label: string
  iconName?: string
  color: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      style={{ borderLeftColor: color, backgroundColor: tinted(color) }}
      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border-l-[3px] text-gray-700 dark:text-zinc-200 active:scale-95 transition-transform"
    >
      <HabitIconGlyph name={iconName} color={color} size={13} />
      <span className="truncate max-w-[160px]">{label}</span>
    </button>
  )
}

function MobilePickerSheet({
  habitGroups, tasks, onPick, onClose,
}: {
  habitGroups: { cat: HabitCategory | null; items: Habit[] }[]
  tasks: Task[]
  onPick: (id: string, kind: 'habit' | 'task', label: string) => void
  onClose: () => void
}) {
  const empty = habitGroups.length === 0 && tasks.length === 0

  return (
    <div
      className="md:hidden fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end justify-center z-50 modal-overlay"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-zinc-900 rounded-t-2xl w-full max-h-[70dvh] flex flex-col shadow-xl modal-sheet"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-zinc-800">
          <span className="text-sm font-semibold text-gray-900 dark:text-zinc-50">Choisir un élément</span>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300">
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto p-3 flex flex-col gap-3">
          {habitGroups.map(({ cat, items }) => (
            <div key={cat?.id ?? 'none'} className="flex flex-col gap-1.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 dark:text-zinc-500 px-0.5">
                {cat && <span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: cat.color }} />}
                {cat?.name ?? 'Sans catégorie'}
              </p>
              <div className="flex flex-wrap gap-2">
                {items.map(h => (
                  <SheetChip
                    key={h.id}
                    label={h.name}
                    iconName={h.icon}
                    color={cat?.color ?? DEFAULT_HABIT_COLOR}
                    onClick={() => onPick(h.id, 'habit', h.name)}
                  />
                ))}
              </div>
            </div>
          ))}
          {PRIORITY_ORDER.map(priority => {
            const items = tasks.filter(t => t.priority === priority)
            if (items.length === 0) return null
            return (
              <div key={priority} className="flex flex-col gap-1.5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 dark:text-zinc-500 px-0.5">
                  <span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: TASK_PRIORITY_COLOR[priority] }} />
                  {PRIORITY_LABELS[priority]}
                </p>
                <div className="flex flex-wrap gap-2">
                  {items.map(t => (
                    <SheetChip
                      key={t.id}
                      label={t.title}
                      color={TASK_PRIORITY_COLOR[t.priority]}
                      onClick={() => onPick(t.id, 'task', t.title)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
          {empty && (
            <p className="text-xs text-indigo-400 text-center py-4">Tout planifié ✓</p>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Desktop panel item (full-width draggable row) ────────────────────────────

function DesktopPanelItem({
  id, label, kind, color, iconName,
}: {
  id: string
  label: string
  kind: 'habit' | 'task'
  color: string
  iconName?: string
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${kind}-${id}` })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        touchAction: 'none',
        opacity: isDragging ? 0.3 : 1,
        borderLeftColor: color,
        backgroundColor: tinted(color),
      }}
      className="group flex items-center gap-2 h-10 px-2 rounded-xl cursor-grab active:cursor-grabbing select-none border-l-[3px] shadow-sm hover:brightness-95 dark:hover:brightness-110 transition-[filter]"
    >
      <GripVertical size={12} className="shrink-0 text-gray-300 dark:text-zinc-600 group-hover:text-gray-400 dark:group-hover:text-zinc-400 transition-colors" />
      <HabitIconGlyph name={iconName} color={color} />
      <span className="text-sm text-gray-700 dark:text-zinc-300 truncate flex-1">{label}</span>
    </div>
  )
}

// ─── Desktop panel item drag overlay ─────────────────────────────────────────

function DesktopPanelItemOverlay({ label, color, iconName }: { label: string; color: string; iconName?: string }) {
  return (
    <div
      style={{ borderLeftColor: color, backgroundColor: tinted(color) }}
      className="flex items-center gap-2 h-10 px-2 w-48 rounded-xl border-l-[3px] shadow-xl opacity-95"
    >
      <GripVertical size={12} className="shrink-0 text-gray-400" />
      <HabitIconGlyph name={iconName} color={color} />
      <span className="text-sm text-gray-700 dark:text-zinc-300 truncate flex-1">{label}</span>
    </div>
  )
}

// ─── Current time line ────────────────────────────────────────────────────────

function CurrentTimeLine() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])
  const h = now.getHours()
  if (h < GRID_START || h >= GRID_END) return null
  const top = (h - GRID_START) * 60 + now.getMinutes()
  const label = `${String(h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return (
    <div
      style={{ position: 'absolute', top: `${top}px`, left: '-36px', right: 0, zIndex: 5 }}
      className="flex items-center pointer-events-none"
    >
      <span className="w-9 text-center text-[9px] font-semibold text-white bg-red-500 rounded-full py-0.5 shrink-0">
        {label}
      </span>
      <div className="flex-1 h-px bg-red-500" />
    </div>
  )
}

// ─── Event block ──────────────────────────────────────────────────────────────

function EventBlock({
  event,
  color,
  iconName,
  description,
  col,
  cols,
  onDelete,
  onResize,
}: {
  event: AgendaEvent
  color: string
  iconName?: string
  description?: string
  col: number
  cols: number
  onDelete: (id: string) => void
  onResize: (id: string, duration: number) => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `event-${event.id}` })
  const [liveHeight, setLiveHeight] = useState<number | null>(null)
  const resizeRef = useRef<{ startY: number; startDur: number } | null>(null)

  const top = eventTopPx(event.start_at)
  const height = liveHeight ?? event.duration_minutes

  function startResize(e: React.PointerEvent) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    resizeRef.current = { startY: e.clientY, startDur: event.duration_minutes }
    setLiveHeight(event.duration_minutes)
  }

  function moveResize(e: React.PointerEvent) {
    if (!resizeRef.current) return
    const delta = e.clientY - resizeRef.current.startY
    const maxDur = TOTAL_HOURS * 60 - top
    setLiveHeight(clamp(snapTo(resizeRef.current.startDur + delta), SNAP_MIN, maxDur))
  }

  function endResize(_e: React.PointerEvent) {
    if (!resizeRef.current || liveHeight === null) return
    onResize(event.id, liveHeight)
    resizeRef.current = null
    setLiveHeight(null)
  }

  const isResizing = liveHeight !== null
  const fullWidth = isDragging || isResizing

  return (
    <div
      ref={setNodeRef}
      onClick={e => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: `${top}px`,
        height: `${height}px`,
        left: fullWidth ? '2px' : `calc(${(col / cols) * 100}% + 2px)`,
        width: fullWidth ? 'calc(100% - 4px)' : `calc(${100 / cols}% - 4px)`,
        opacity: isDragging ? 0.3 : 1,
        zIndex: isDragging ? 20 : 1,
        touchAction: 'none',
        backgroundColor: color,
        borderLeftColor: brighten(color),
      }}
      className="border-l-[3px] rounded-xl overflow-hidden shadow-sm"
    >
      <div
        {...attributes}
        {...listeners}
        className="p-1.5 flex flex-col cursor-grab active:cursor-grabbing select-none"
        style={{ height: `${height - 12}px`, overflow: 'hidden' }}
      >
        <div className="flex items-start gap-1">
          <HabitIconGlyph name={iconName} color="#ffffff" size={11} />
          <span className="text-xs font-semibold text-white leading-tight truncate flex-1">
            {event.title}
          </span>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onDelete(event.id) }}
            className="text-white/60 hover:text-white shrink-0"
          >
            <X size={10} />
          </button>
        </div>
        {height >= 40 && (
          <span className="flex items-center gap-1 text-[10px] text-white/80 mt-0.5">
            <Clock size={9} />
            {fmtTimeRange(event.start_at, height)}
          </span>
        )}
        {height >= 60 && description && (
          <span className="text-[10px] text-white/70 mt-0.5 line-clamp-2">
            {description}
          </span>
        )}
      </div>
      <div
        className="absolute bottom-0 left-0 right-0 h-3 cursor-ns-resize flex items-center justify-center"
        onPointerDown={startResize}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
      >
        {!isResizing && <div className="w-8 h-0.5 rounded-full bg-white/40" />}
      </div>
      {isResizing && (
        <>
          <div className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-white border-2 shadow" style={{ borderColor: color }} />
          <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full bg-white border-2 shadow" style={{ borderColor: color }} />
        </>
      )}
    </div>
  )
}

// ─── Grid ─────────────────────────────────────────────────────────────────────

function AgendaGrid({
  events, onDelete, onResize, hasSelection, habits, tasks, categories, dragPreview,
}: {
  events: AgendaEvent[]
  onDelete: (id: string) => void
  onResize: (id: string, dur: number) => void
  hasSelection: boolean
  habits: Habit[]
  tasks: Task[]
  categories: HabitCategory[]
  dragPreview: { top: number; duration: number; label: string } | null
}) {
  const { setNodeRef, isOver } = useDroppable({ id: 'agenda-grid' })

  return (
    <div
      ref={setNodeRef}
      style={{ height: `${TOTAL_HOURS * HOUR_HEIGHT}px` }}
      className={`relative transition-colors ${
        isOver
          ? 'bg-indigo-50/40 dark:bg-indigo-950/20'
          : hasSelection
            ? 'bg-violet-50/20 dark:bg-violet-950/10 cursor-crosshair'
            : ''
      }`}
    >
      {HOURS.map(h => (
        <div
          key={h}
          style={{
            position: 'absolute',
            top: `${(h - GRID_START) * HOUR_HEIGHT}px`,
            left: 0,
            right: 0,
            height: `${HOUR_HEIGHT}px`,
          }}
          className="border-t border-gray-100 dark:border-zinc-800/80"
        >
          <span className="absolute -top-2.5 left-0 w-9 text-right pr-2 text-[10px] text-gray-400 dark:text-zinc-500 select-none leading-none">
            {h}h
          </span>
          {[15, 30].map(m => (
            <span
              key={m}
              style={{ position: 'absolute', top: `${m - 5}px`, left: 0 }}
              className="w-9 text-right pr-2 text-[9px] text-gray-300 dark:text-zinc-600 select-none leading-none"
            >
              :{m}
            </span>
          ))}
        </div>
      ))}
      <div className="absolute top-0 bottom-0 left-9 right-0">
        <CurrentTimeLine />
        {dragPreview && (
          <div
            style={{ position: 'absolute', top: `${dragPreview.top}px`, height: `${dragPreview.duration}px`, left: 0, right: 0, zIndex: 10 }}
            className="border-2 border-dashed border-indigo-400 dark:border-indigo-500 rounded-xl bg-indigo-50/50 dark:bg-indigo-500/10 pointer-events-none flex items-start p-1.5"
          >
            <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">{dragPreview.label}</span>
          </div>
        )}
        {layoutEvents(events).map(({ event: e, col, cols }) => (
          <EventBlock
            key={e.id}
            event={e}
            color={eventColor(e, habits, tasks, categories)}
            iconName={eventIcon(e, habits)}
            description={eventDescription(e, tasks)}
            col={col}
            cols={cols}
            onDelete={onDelete}
            onResize={onResize}
          />
        ))}
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AgendaPage() {
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [habits, setHabits] = useState<Habit[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<HabitCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [dragPreview, setDragPreview] = useState<{ top: number; duration: number; label: string } | null>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<{
    id: string
    kind: 'habit' | 'task'
    label: string
  } | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const today = todayStr()

  // Mouse: instant drag. Touch: long-press (250ms) so scroll still works — mirrors HabitsPage.tsx
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  useEffect(() => {
    Promise.all([
      api<{ events: AgendaEvent[] }>(`/api/events?date=${today}`),
      api<{ habits: (Habit & { logs: unknown[] })[] }>('/api/habits'),
      api<{ tasks: Task[] }>('/api/tasks'),
      api<HabitCategory[]>('/api/habit-categories'),
    ]).then(([ev, ha, ta, cats]) => {
      setEvents(ev.events)
      setHabits(ha.habits.filter(h => !h.archived_at))
      setTasks(ta.tasks.filter(t => t.column_id !== 'done' && t.column_id !== 'archived'))
      setCategories(cats)
    }).finally(() => setLoading(false))
  }, [today])

  async function createEvent(snappedMin: number, sourceId: string, kind: 'habit' | 'task', title: string) {
    const start_at = minsToStartAt(today, snappedMin)
    const isHabit = kind === 'habit'
    try {
      const { event: created } = await api<{ event: AgendaEvent }>('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          start_at,
          duration_minutes: DEFAULT_DUR,
          ...(isHabit ? { habit_id: sourceId } : { task_id: sourceId }),
        }),
      })
      setEvents(prev => [...prev, created])
    } catch { /* optimistic: block disappears from panel until reload */ }
  }

  // Mobile: tap on grid scroll container places the selected item
  function handleGridTap(e: React.MouseEvent<HTMLDivElement>) {
    if (!selectedItem || !gridRef.current) return
    const rect = gridRef.current.getBoundingClientRect()
    const dropY = e.clientY - rect.top + gridRef.current.scrollTop
    const snappedMin = clamp(snapTo(dropY), 0, TOTAL_HOURS * 60 - DEFAULT_DUR)
    void createEvent(snappedMin, selectedItem.id, selectedItem.kind, selectedItem.label)
    setSelectedItem(null)
  }

  function pickFromSheet(id: string, kind: 'habit' | 'task', label: string) {
    setSelectedItem({ id, kind, label })
    setIsPickerOpen(false)
  }

  function handleDragStart(e: DragStartEvent) {
    setActiveDragId(String(e.active.id))
  }

  // Pointer position (activator + delta) — element rect is wrong for cross-container drags
  function dropYFromEvent(e: { delta: { x: number; y: number }; activatorEvent: Event }): number | null {
    if (!gridRef.current) return null
    const ae = e.activatorEvent
    const startY = 'changedTouches' in ae
      ? (ae as TouchEvent).changedTouches[0].clientY
      : (ae as MouseEvent).clientY
    const finalClientY = startY + e.delta.y
    const gridRect = gridRef.current.getBoundingClientRect()
    return finalClientY - gridRect.top + gridRef.current.scrollTop
  }

  // Live preview while dragging — shows exactly where the item will land
  function handleDragMove(e: DragMoveEvent) {
    const { active, over } = e
    if (!over || over.id !== 'agenda-grid') { setDragPreview(null); return }
    const activeId = String(active.id)
    let duration = DEFAULT_DUR
    if (activeId.startsWith('event-')) {
      duration = events.find(ev => ev.id === activeId.slice('event-'.length))?.duration_minutes ?? DEFAULT_DUR
    } else if (!activeId.startsWith('habit-') && !activeId.startsWith('task-')) {
      setDragPreview(null)
      return
    }
    const dropY = dropYFromEvent(e)
    if (dropY === null) { setDragPreview(null); return }
    const snappedMin = clamp(snapTo(dropY), 0, TOTAL_HOURS * 60 - duration)
    setDragPreview({
      top: snappedMin,
      duration,
      label: `${fmtTime(minsToStartAt(today, snappedMin))} · ${fmtDur(duration)}`,
    })
  }

  async function handleDragEnd(e: DragEndEvent) {
    setActiveDragId(null)
    setDragPreview(null)
    const { active, over } = e
    if (!over || over.id !== 'agenda-grid') return
    const dropY = dropYFromEvent(e)
    if (dropY === null) return
    const activeId = String(active.id)

    if (activeId.startsWith('event-')) {
      const eventId = activeId.slice('event-'.length)
      const duration = events.find(ev => ev.id === eventId)?.duration_minutes ?? DEFAULT_DUR
      const snappedMin = clamp(snapTo(dropY), 0, TOTAL_HOURS * 60 - duration)
      const start_at = minsToStartAt(today, snappedMin)
      setEvents(prev => prev.map(ev => ev.id === eventId ? { ...ev, start_at } : ev))
      try {
        const { event: updated } = await api<{ event: AgendaEvent }>(`/api/events/${eventId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ start_at }),
        })
        setEvents(prev => prev.map(ev => ev.id === eventId ? updated : ev))
      } catch { /* keep optimistic position */ }
      return
    }

    const snappedMin = clamp(snapTo(dropY), 0, TOTAL_HOURS * 60 - DEFAULT_DUR)
    const isHabit = activeId.startsWith('habit-')
    const sourceId = activeId.slice(isHabit ? 'habit-'.length : 'task-'.length)
    const title = isHabit
      ? (habits.find(h => h.id === sourceId)?.name ?? 'Bloc')
      : (tasks.find(t => t.id === sourceId)?.title ?? 'Bloc')
    await createEvent(snappedMin, sourceId, isHabit ? 'habit' : 'task', title)
  }

  async function deleteEvent(id: string) {
    setEvents(prev => prev.filter(e => e.id !== id))
    try { await api(`/api/events/${id}`, { method: 'DELETE' }) } catch { /* optimistic */ }
  }

  async function resizeEvent(id: string, duration_minutes: number) {
    setEvents(prev => prev.map(e => e.id === id ? { ...e, duration_minutes } : e))
    try {
      await api<{ event: AgendaEvent }>(`/api/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration_minutes }),
      })
    } catch { /* optimistic */ }
  }

  const scheduledHabitIds = new Set(events.map(e => e.habit_id).filter((x): x is string => !!x))
  const scheduledTaskIds = new Set(events.map(e => e.task_id).filter((x): x is string => !!x))
  const panelHabits = habits.filter(h => !scheduledHabitIds.has(h.id))
  const panelTasks = tasks.filter(t => !scheduledTaskIds.has(t.id))

  const habitGroups = [
    ...categories.map(cat => ({ cat, items: panelHabits.filter(h => h.category_id === cat.id) })),
    { cat: null, items: panelHabits.filter(h => !categories.some(c => c.id === h.category_id)) },
  ].filter(g => g.items.length > 0)

  const dateLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  function renderOverlay() {
    if (!activeDragId) return null
    if (activeDragId.startsWith('habit-')) {
      const h = habits.find(x => x.id === activeDragId.slice('habit-'.length))
      return h ? <DesktopPanelItemOverlay label={h.name} iconName={h.icon} color={habitColor(h, categories)} /> : null
    }
    if (activeDragId.startsWith('task-')) {
      const t = tasks.find(x => x.id === activeDragId.slice('task-'.length))
      return t ? <DesktopPanelItemOverlay label={t.title} color={TASK_PRIORITY_COLOR[t.priority]} /> : null
    }
    if (activeDragId.startsWith('event-')) {
      const ev = events.find(x => x.id === activeDragId.slice('event-'.length))
      if (!ev) return null
      const color = eventColor(ev, habits, tasks, categories)
      return (
        <div
          style={{
            height: `${Math.min(ev.duration_minutes, 120)}px`, width: '180px',
            backgroundColor: color, borderLeftColor: brighten(color),
          }}
          className="rounded-xl border-l-[3px] p-1.5 shadow-lg"
        >
          <span className="text-xs font-semibold text-white truncate block">{ev.title}</span>
          <span className="text-[10px] text-white/80">{fmtTimeRange(ev.start_at, ev.duration_minutes)}</span>
        </div>
      )
    }
    return null
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-gray-400 dark:text-zinc-500">
        Chargement…
      </div>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={() => { setActiveDragId(null); setDragPreview(null) }}
    >
      <div className="flex flex-col md:flex-row h-full overflow-hidden relative">

        {/* ── Desktop panel ──────────────────────────────────────── */}
        <div className="hidden md:flex md:w-52 shrink-0 border-r border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex-col">
          <div className="flex items-center gap-2 px-3 py-3 border-b border-gray-100 dark:border-zinc-800">
            <Calendar size={13} className="text-indigo-500 shrink-0" />
            <span className="text-xs text-gray-600 dark:text-zinc-400 capitalize leading-tight">{dateLabel}</span>
          </div>

          <div className="flex flex-col gap-2 p-3 flex-1 overflow-y-auto">
            {panelHabits.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-zinc-500 font-semibold flex items-center justify-between px-0.5">
                  <span>Habitudes</span>
                  <span className="font-normal normal-case">{panelHabits.length}</span>
                </p>
                {habitGroups.map(({ cat, items }) => (
                  <div key={cat?.id ?? 'none'} className="flex flex-col gap-1">
                    {cat && (
                      <p className="flex items-center gap-1.5 text-[10px] text-gray-400 dark:text-zinc-500 px-0.5">
                        <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ backgroundColor: cat.color }} />
                        {cat.name}
                      </p>
                    )}
                    {items.map(h => (
                      <DesktopPanelItem
                        key={h.id} id={h.id} label={h.name} kind="habit"
                        color={habitColor(h, categories)} iconName={h.icon}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
            {panelTasks.length > 0 && (
              <div className="flex flex-col gap-1 mt-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-zinc-500 font-semibold flex items-center justify-between px-0.5">
                  <span>Tâches</span>
                  <span className="font-normal normal-case">{panelTasks.length}</span>
                </p>
                {panelTasks.map(t => (
                  <DesktopPanelItem
                    key={t.id} id={t.id} label={t.title} kind="task"
                    color={TASK_PRIORITY_COLOR[t.priority]}
                  />
                ))}
              </div>
            )}
            {panelHabits.length === 0 && panelTasks.length === 0 && (
              <div className="flex flex-col items-center justify-center flex-1 gap-1.5">
                <span className="text-xl">✓</span>
                <p className="text-xs text-gray-400 dark:text-zinc-500 text-center">Tout planifié</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Mobile date bar ────────────────────────────────────── */}
        <div className="md:hidden flex items-center justify-end px-3 py-2.5 border-b border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <button
            onClick={() => setIsPickerOpen(true)}
            className="w-8 h-8 rounded-full bg-indigo-600 text-white shadow-sm flex items-center justify-center active:scale-95 transition-transform shrink-0"
          >
            <Plus size={16} />
          </button>
        </div>

        <WeekStrip />
        <p className="md:hidden text-center text-sm font-semibold text-gray-800 dark:text-zinc-100 py-2 border-b border-gray-100 dark:border-zinc-800">
          {bigDateLabel()}
        </p>

        {/* ── Mobile selection banner ────────────────────────────── */}
        {selectedItem && <SelectionBanner item={selectedItem} onCancel={() => setSelectedItem(null)} />}

        {/* ── Grid scroll container ──────────────────────────────── */}
        <div
          ref={gridRef}
          className="flex-1 overflow-y-auto pb-20 md:pb-4"
          onClick={handleGridTap}
        >
          <AgendaGrid
            events={events}
            onDelete={deleteEvent}
            onResize={resizeEvent}
            hasSelection={selectedItem !== null}
            habits={habits}
            tasks={tasks}
            categories={categories}
            dragPreview={dragPreview}
          />
        </div>

        {isPickerOpen && (
          <MobilePickerSheet
            habitGroups={habitGroups}
            tasks={panelTasks}
            onPick={pickFromSheet}
            onClose={() => setIsPickerOpen(false)}
          />
        )}

      </div>

      <DragOverlay dropAnimation={null}>
        {renderOverlay()}
      </DragOverlay>
    </DndContext>
  )
}
