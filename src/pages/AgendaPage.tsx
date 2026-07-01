import { useState, useEffect, useRef } from 'react'
import { Calendar, GripVertical, X } from 'lucide-react'
import {
  DndContext, DragOverlay, type DragEndEvent, type DragStartEvent,
  useDraggable, useDroppable,
  PointerSensor, useSensors, useSensor,
} from '@dnd-kit/core'
import type { Habit, Task } from '../types'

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
const GRID_START = 8
const GRID_END = 23
const SNAP_MIN = 30
const DEFAULT_DUR = 60
const TOTAL_HOURS = GRID_END - GRID_START
const HOURS = Array.from({ length: TOTAL_HOURS }, (_, i) => GRID_START + i)

// Detect touch device once at load; gates DnD on EventBlocks
const IS_TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

function snapTo(val: number): number { return Math.round(val / SNAP_MIN) * SNAP_MIN }
function clamp(val: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, val)) }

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

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(url, opts)
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json() as Promise<T>
}

// ─── Mobile panel item (tap-to-select) ───────────────────────────────────────

function MobilePanelItem({
  label, kind, isSelected, onSelect,
}: {
  label: string
  kind: 'habit' | 'task'
  isSelected: boolean
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex items-center px-3 py-2.5 rounded-xl text-sm font-medium select-none border transition-all duration-100 shrink-0 ${
        isSelected
          ? kind === 'habit'
            ? 'bg-violet-100 dark:bg-violet-900/60 text-violet-800 dark:text-violet-200 border-violet-400 dark:border-violet-500 ring-2 ring-violet-400/40 scale-95'
            : 'bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 border-sky-400 dark:border-sky-500 ring-2 ring-sky-400/40 scale-95'
          : kind === 'habit'
            ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700'
            : 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-700'
      }`}
    >
      <span className="truncate max-w-[130px]">{label}</span>
    </button>
  )
}

// ─── Selection banner (mobile, below strip) ───────────────────────────────────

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

// ─── Desktop panel item (full-width draggable row) ────────────────────────────

function DesktopPanelItem({ id, label, kind }: { id: string; label: string; kind: 'habit' | 'task' }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${kind}-${id}` })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ touchAction: 'none', opacity: isDragging ? 0.3 : 1 }}
      className={`group flex items-center gap-2 h-10 px-2 rounded-lg cursor-grab active:cursor-grabbing select-none border-l-[3px] bg-white dark:bg-zinc-800/80 hover:bg-gray-50 dark:hover:bg-zinc-700/80 transition-colors ${
        kind === 'habit'
          ? 'border-l-violet-400 dark:border-l-violet-500'
          : 'border-l-sky-400 dark:border-l-sky-500'
      }`}
    >
      <GripVertical size={12} className="shrink-0 text-gray-300 dark:text-zinc-600 group-hover:text-gray-400 dark:group-hover:text-zinc-400 transition-colors" />
      <span className="text-sm text-gray-700 dark:text-zinc-300 truncate flex-1">{label}</span>
    </div>
  )
}

// ─── Desktop panel item drag overlay ─────────────────────────────────────────

function DesktopPanelItemOverlay({ label, kind }: { label: string; kind: 'habit' | 'task' }) {
  return (
    <div className={`flex items-center gap-2 h-10 px-2 w-48 rounded-lg border-l-[3px] bg-white dark:bg-zinc-800 shadow-xl opacity-95 ${
      kind === 'habit' ? 'border-l-violet-400' : 'border-l-sky-400'
    }`}>
      <GripVertical size={12} className="shrink-0 text-gray-400" />
      <span className="text-sm text-gray-700 dark:text-zinc-300 truncate flex-1">{label}</span>
    </div>
  )
}

// ─── Current time line ────────────────────────────────────────────────────────

function CurrentTimeLine() {
  const [top, setTop] = useState(() => {
    const d = new Date()
    return (d.getHours() - GRID_START) * 60 + d.getMinutes()
  })
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date()
      setTop((d.getHours() - GRID_START) * 60 + d.getMinutes())
    }, 60000)
    return () => clearInterval(id)
  }, [])
  const h = new Date().getHours()
  if (h < GRID_START || h >= GRID_END) return null
  return (
    <div
      style={{ position: 'absolute', top: `${top}px`, left: 0, right: 0, zIndex: 5 }}
      className="flex items-center pointer-events-none"
    >
      <div className="w-2 h-2 rounded-full bg-red-400 dark:bg-red-500 shrink-0 -ml-1" />
      <div className="flex-1 h-px bg-red-400 dark:bg-red-500" />
    </div>
  )
}

// ─── Event block ──────────────────────────────────────────────────────────────

function EventBlock({
  event,
  onDelete,
  onResize,
}: {
  event: AgendaEvent
  onDelete: (id: string) => void
  onResize: (id: string, duration: number) => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `event-${event.id}`,
    disabled: IS_TOUCH,   // mobile: no drag; tap-to-place handles placement
  })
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
    setLiveHeight(Math.max(SNAP_MIN, snapTo(resizeRef.current.startDur + delta)))
  }

  function endResize(_e: React.PointerEvent) {
    if (!resizeRef.current || liveHeight === null) return
    onResize(event.id, liveHeight)
    resizeRef.current = null
    setLiveHeight(null)
  }

  return (
    <div
      ref={setNodeRef}
      onClick={e => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: `${top}px`,
        height: `${height}px`,
        left: '2px',
        right: '2px',
        opacity: isDragging ? 0.3 : 1,
        zIndex: isDragging ? 20 : 1,
        touchAction: 'none',
      }}
      className="bg-indigo-100 dark:bg-indigo-900/50 border border-indigo-300 dark:border-indigo-600 rounded-lg overflow-hidden"
    >
      <div
        {...attributes}
        {...listeners}
        className="p-1.5 flex flex-col cursor-grab active:cursor-grabbing select-none"
        style={{ height: `${height - 12}px`, overflow: 'hidden' }}
      >
        <div className="flex items-start gap-1">
          <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200 leading-tight truncate flex-1">
            {event.title}
          </span>
          <button
            onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onDelete(event.id) }}
            className="text-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-300 shrink-0"
          >
            <X size={10} />
          </button>
        </div>
        {height >= 40 && (
          <span className="text-[10px] text-indigo-500 dark:text-indigo-400 mt-0.5">
            {fmtTime(event.start_at)} · {fmtDur(height)}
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
        <div className="w-8 h-0.5 rounded-full bg-indigo-300 dark:bg-indigo-600" />
      </div>
    </div>
  )
}

// ─── Grid ─────────────────────────────────────────────────────────────────────

function AgendaGrid({
  events,
  onDelete,
  onResize,
  hasSelection,
}: {
  events: AgendaEvent[]
  onDelete: (id: string) => void
  onResize: (id: string, dur: number) => void
  hasSelection: boolean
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
          <div
            style={{ position: 'absolute', top: '30px', left: '36px', right: 0 }}
            className="border-t border-dashed border-gray-100 dark:border-zinc-800/50"
          />
        </div>
      ))}
      <div className="absolute top-0 bottom-0 left-9 right-0">
        <CurrentTimeLine />
        {events.map(e => (
          <EventBlock key={e.id} event={e} onDelete={onDelete} onResize={onResize} />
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
  const [loading, setLoading] = useState(true)
  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<{
    id: string
    kind: 'habit' | 'task'
    label: string
  } | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const today = todayStr()

  // PointerSensor only — TouchSensor removed; mobile uses tap-to-place
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )

  useEffect(() => {
    Promise.all([
      api<{ events: AgendaEvent[] }>(`/api/events?date=${today}`),
      api<{ habits: (Habit & { logs: unknown[] })[] }>('/api/habits'),
      api<{ tasks: Task[] }>('/api/tasks'),
    ]).then(([ev, ha, ta]) => {
      setEvents(ev.events)
      setHabits(ha.habits.filter(h => !h.archived_at))
      setTasks(ta.tasks.filter(t => t.column_id !== 'done' && t.column_id !== 'archived'))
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

  function toggleMobileSelection(id: string, kind: 'habit' | 'task', label: string) {
    setSelectedItem(prev => prev?.id === id && prev.kind === kind ? null : { id, kind, label })
  }

  function handleDragStart(e: DragStartEvent) {
    setActiveDragId(String(e.active.id))
  }

  async function handleDragEnd(e: DragEndEvent) {
    setActiveDragId(null)
    const { active, over, delta } = e
    if (!over || over.id !== 'agenda-grid' || !gridRef.current) return

    // Use pointer position (activator + delta) — element rect is wrong for cross-container drags
    const ae = e.activatorEvent
    const startY = 'changedTouches' in ae
      ? (ae as TouchEvent).changedTouches[0].clientY
      : (ae as MouseEvent).clientY
    const finalClientY = startY + delta.y

    const gridRect = gridRef.current.getBoundingClientRect()
    const scrollTop = gridRef.current.scrollTop
    const dropY = finalClientY - gridRect.top + scrollTop
    const snappedMin = clamp(snapTo(dropY), 0, TOTAL_HOURS * 60 - DEFAULT_DUR)
    const start_at = minsToStartAt(today, snappedMin)
    const activeId = String(active.id)

    if (activeId.startsWith('event-')) {
      const eventId = activeId.slice('event-'.length)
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

  const dateLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  function renderOverlay() {
    if (!activeDragId) return null
    if (activeDragId.startsWith('habit-')) {
      const h = habits.find(x => x.id === activeDragId.slice('habit-'.length))
      return h ? <DesktopPanelItemOverlay label={h.name} kind="habit" /> : null
    }
    if (activeDragId.startsWith('task-')) {
      const t = tasks.find(x => x.id === activeDragId.slice('task-'.length))
      return t ? <DesktopPanelItemOverlay label={t.title} kind="task" /> : null
    }
    if (activeDragId.startsWith('event-')) {
      const ev = events.find(x => x.id === activeDragId.slice('event-'.length))
      if (!ev) return null
      return (
        <div
          style={{ height: `${Math.min(ev.duration_minutes, 120)}px`, width: '180px' }}
          className="bg-indigo-100 dark:bg-indigo-900/50 border border-indigo-300 dark:border-indigo-600 rounded-lg p-1.5 shadow-lg"
        >
          <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200 truncate block">{ev.title}</span>
          <span className="text-[10px] text-indigo-500 dark:text-indigo-400">{fmtTime(ev.start_at)} · {fmtDur(ev.duration_minutes)}</span>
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
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveDragId(null)}>
      <div className="flex flex-col md:flex-row h-full overflow-hidden">

        {/* ── Panel ──────────────────────────────────────────────── */}
        <div className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col">

          {/* Desktop header */}
          <div className="hidden md:flex items-center gap-2 px-3 py-3 border-b border-gray-100 dark:border-zinc-800">
            <Calendar size={13} className="text-indigo-500 shrink-0" />
            <span className="text-xs text-gray-600 dark:text-zinc-400 capitalize leading-tight">{dateLabel}</span>
          </div>

          {/* Mobile: horizontal scroll strip */}
          <div className="md:hidden flex items-center gap-2.5 px-3 py-3 overflow-x-auto">
            <span className="text-[11px] text-gray-400 dark:text-zinc-500 shrink-0 capitalize font-medium">{dateLabel}</span>
            {(panelHabits.length > 0 || panelTasks.length > 0) && (
              <span className="text-gray-300 dark:text-zinc-600 shrink-0">·</span>
            )}
            {panelHabits.map(h => (
              <MobilePanelItem
                key={h.id}
                label={h.name}
                kind="habit"
                isSelected={selectedItem?.id === h.id && selectedItem.kind === 'habit'}
                onSelect={() => toggleMobileSelection(h.id, 'habit', h.name)}
              />
            ))}
            {panelTasks.map(t => (
              <MobilePanelItem
                key={t.id}
                label={t.title}
                kind="task"
                isSelected={selectedItem?.id === t.id && selectedItem.kind === 'task'}
                onSelect={() => toggleMobileSelection(t.id, 'task', t.title)}
              />
            ))}
            {panelHabits.length === 0 && panelTasks.length === 0 && (
              <span className="text-[11px] text-indigo-400 shrink-0">Tout planifié ✓</span>
            )}
          </div>

          {/* Mobile: banner shown below strip when item selected */}
          {selectedItem && <SelectionBanner item={selectedItem} onCancel={() => setSelectedItem(null)} />}

          {/* Desktop: draggable item list */}
          <div className="hidden md:flex flex-col gap-2 p-3 flex-1 overflow-y-auto">
            {panelHabits.length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-zinc-500 font-semibold flex items-center justify-between px-0.5">
                  <span>Habitudes</span>
                  <span className="font-normal normal-case">{panelHabits.length}</span>
                </p>
                {panelHabits.map(h => (
                  <DesktopPanelItem key={h.id} id={h.id} label={h.name} kind="habit" />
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
                  <DesktopPanelItem key={t.id} id={t.id} label={t.title} kind="task" />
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
          />
        </div>

      </div>

      <DragOverlay dropAnimation={null}>
        {renderOverlay()}
      </DragOverlay>
    </DndContext>
  )
}
