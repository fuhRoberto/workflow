import { useState, useEffect, useCallback } from 'react'
import { Plus, ChevronLeft, ChevronRight, X, Clock, Trash2, Pencil } from 'lucide-react'
import type { CalendarEvent } from '../types'
import {
  todayISO, getWeekDays, getMonthGrid,
  eventsForDay, eventTime, endTime, formatDuration,
} from '../agenda/agendaUtils'

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

type ViewMode = 'week' | 'month'

type FormData = {
  title: string
  note: string
  date: string
  time: string
  duration_minutes: number
  color: string
}

const DAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
const HOUR_H = 60 // px per hour = 1px per minute

const COLOR_PALETTE = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#0ea5e9', '#3b82f6', '#64748b', '#a16207',
]

function computeEndTime(startTime: string, durationMin: number): string {
  const [h, m] = startTime.split(':').map(Number)
  const endMin = h * 60 + m + durationMin
  const eh = Math.floor(endMin / 60) % 24
  const em = endMin % 60
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`
}

function EventForm({
  initial, onSave, onClose,
}: {
  initial?: Partial<CalendarEvent> & { defaultDate?: string }
  onSave: (data: FormData) => Promise<void>
  onClose: () => void
}) {
  const existingDate = initial?.start_at?.slice(0, 10) ?? initial?.defaultDate ?? todayISO()
  const existingTime = initial?.start_at?.slice(11, 16) ?? '09:00'

  const [durationMode, setDurationMode] = useState<'minutes' | 'end_time'>('minutes')
  const [form, setForm] = useState<FormData>({
    title:            initial?.title ?? '',
    note:             initial?.note ?? '',
    date:             existingDate,
    time:             existingTime,
    duration_minutes: initial?.duration_minutes ?? 60,
    color:            initial?.color ?? '#6366f1',
  })
  const [saving, setSaving] = useState(false)

  function handleEndTimeChange(et: string) {
    const [sh, sm] = form.time.split(':').map(Number)
    const [eh, em] = et.split(':').map(Number)
    const duration = Math.max((eh * 60 + em) - (sh * 60 + sm), 1)
    setForm(f => ({ ...f, duration_minutes: duration }))
  }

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
            {initial?.id ? "Modifier l'événement" : 'Nouvel événement'}
          </h2>
          <button onClick={onClose} className="text-gray-300 dark:text-zinc-600 hover:text-gray-500 dark:hover:text-zinc-400">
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
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-gray-500 dark:text-zinc-400">
              Date
              <input type="date" value={form.date}
                onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))}
                className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
            </label>
            <label className="text-xs text-gray-500 dark:text-zinc-400">
              Heure
              <input type="time" value={form.time}
                onChange={(e) => setForm(f => ({ ...f, time: e.target.value }))}
                className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
            </label>
          </div>

          {/* Duration mode toggle */}
          <div>
            <div className="flex gap-1 mb-1.5">
              {(['minutes', 'end_time'] as const).map(mode => (
                <button key={mode} type="button"
                  onClick={() => setDurationMode(mode)}
                  className={`text-xs px-2.5 py-1 rounded-md transition-colors ${
                    durationMode === mode ? 'bg-[#6366f1] text-white' : 'text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300'
                  }`}>
                  {mode === 'minutes' ? 'Durée (min)' : 'Heure de fin'}
                </button>
              ))}
            </div>
            {durationMode === 'minutes' ? (
              <input type="number" min={1} max={1440} value={form.duration_minutes}
                onChange={(e) => setForm(f => ({ ...f, duration_minutes: Math.max(1, Number(e.target.value)) }))}
                className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
            ) : (
              <input type="time"
                value={computeEndTime(form.time, form.duration_minutes)}
                onChange={(e) => handleEndTimeChange(e.target.value)}
                className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
              />
            )}
            <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1">
              {formatDuration(form.duration_minutes)} — se termine à {computeEndTime(form.time, form.duration_minutes)}
            </p>
          </div>

          {/* Color picker */}
          <div>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1.5">Couleur</p>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map(c => (
                <button key={c} type="button"
                  onClick={() => setForm(f => ({ ...f, color: c }))}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    form.color === c ? 'ring-2 ring-offset-2 ring-gray-400 dark:ring-zinc-500 scale-110' : 'hover:scale-110'
                  }`}
                />
              ))}
            </div>
          </div>

          <textarea placeholder="Note (optionnelle)"
            value={form.note}
            onChange={(e) => setForm(f => ({ ...f, note: e.target.value }))}
            rows={2}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] resize-none bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />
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

function EventChip({
  event, onEdit, onDelete,
}: {
  event: CalendarEvent
  onEdit: (e: CalendarEvent) => void
  onDelete: (e: CalendarEvent) => void
}) {
  const c = event.color || '#6366f1'
  return (
    <div className="group flex items-start gap-1.5 rounded-md px-2 py-1 text-xs border"
      style={{ backgroundColor: `${c}18`, borderColor: `${c}40` }}>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate" style={{ color: c }}>{event.title}</p>
        <p className="flex items-center gap-0.5" style={{ color: `${c}99` }}>
          <Clock size={9} />
          {eventTime(event)} → {endTime(event)}
          <span className="ml-1" style={{ color: `${c}66` }}>({formatDuration(event.duration_minutes)})</span>
        </p>
      </div>
      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onEdit(event)} className="p-0.5 hover:opacity-80" style={{ color: c }}>
          <Pencil size={10} />
        </button>
        <button onClick={() => onDelete(event)} className="p-0.5 text-red-400 hover:text-red-500">
          <Trash2 size={10} />
        </button>
      </div>
    </div>
  )
}

function EventBlock({
  event, onEdit, onDelete,
}: {
  event: CalendarEvent
  onEdit: (e: CalendarEvent) => void
  onDelete: (e: CalendarEvent) => void
}) {
  const start = new Date(event.start_at)
  const startMin = start.getHours() * 60 + start.getMinutes()
  const height = Math.max(event.duration_minutes, 20)
  const c = event.color || '#6366f1'

  return (
    <div
      style={{ top: startMin, height, backgroundColor: c }}
      className="absolute inset-x-0.5 rounded text-white text-[10px] p-1 overflow-hidden z-10 group cursor-default"
      onClick={e => e.stopPropagation()}
    >
      <p className="font-medium truncate leading-tight">{event.title}</p>
      {event.duration_minutes >= 30 && (
        <p className="text-white/75 text-[9px] mt-0.5 leading-tight">
          {eventTime(event)} → {endTime(event)}
        </p>
      )}
      <div className="absolute top-0.5 right-0.5 hidden group-hover:flex gap-0.5 bg-black/20 rounded px-0.5">
        <button onClick={() => onEdit(event)} className="p-0.5 text-white/80 hover:text-white">
          <Pencil size={8} />
        </button>
        <button onClick={() => onDelete(event)} className="p-0.5 text-white/80 hover:text-red-200">
          <Trash2 size={8} />
        </button>
      </div>
    </div>
  )
}

function WeekView({
  weekDays, events, today, onDayClick, onEdit, onDelete,
}: {
  weekDays: string[]
  events: CalendarEvent[]
  today: string
  onDayClick: (d: string) => void
  onEdit: (e: CalendarEvent) => void
  onDelete: (e: CalendarEvent) => void
}) {
  const TOTAL_H = 24 * HOUR_H

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Day headers */}
      <div className="flex shrink-0 pb-2 border-b border-gray-100 dark:border-zinc-800 mb-1">
        <div className="w-10 shrink-0" />
        {weekDays.map((day, i) => {
          const isToday = day === today
          const [,, d] = day.split('-')
          return (
            <div key={day}
              className={`flex-1 flex flex-col items-center py-1 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors
                ${isToday ? 'bg-[#6366f1]/5 dark:bg-[#6366f1]/10' : ''}`}
              onClick={() => onDayClick(day)}>
              <p className={`text-[10px] uppercase ${isToday ? 'text-[#6366f1]/70' : 'text-gray-400 dark:text-zinc-500'}`}>
                {DAY_LABELS[i]}
              </p>
              <span className={`text-sm font-semibold w-7 h-7 rounded-full flex items-center justify-center mt-0.5
                ${isToday ? 'bg-[#6366f1] text-white' : 'text-gray-700 dark:text-zinc-200'}`}>
                {parseInt(d)}
              </span>
            </div>
          )
        })}
      </div>

      {/* Scrollable time grid */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex" style={{ height: `${TOTAL_H}px` }}>
          {/* Hour labels */}
          <div className="w-10 shrink-0 relative select-none">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h}
                style={{ top: h * HOUR_H - 6 }}
                className="absolute right-2 text-[9px] text-gray-300 dark:text-zinc-600 leading-none">
                {String(h).padStart(2, '0')}h
              </div>
            ))}
          </div>

          {/* Day columns */}
          <div className="flex-1 flex gap-px relative">
            {/* Hour lines */}
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h}
                className="absolute inset-x-0 border-t border-gray-100 dark:border-zinc-800/60 pointer-events-none"
                style={{ top: h * HOUR_H }} />
            ))}

            {weekDays.map((day) => {
              const dayEvents = eventsForDay(events, day)
              return (
                <div key={day}
                  className="flex-1 relative cursor-pointer hover:bg-gray-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                  onClick={() => onDayClick(day)}>
                  {dayEvents.map(e => (
                    <EventBlock key={e.id} event={e} onEdit={onEdit} onDelete={onDelete} />
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function MonthView({
  year, month, events, today, selectedDay, onDayClick, onEdit, onDelete,
}: {
  year: number
  month: number
  events: CalendarEvent[]
  today: string
  selectedDay: string | null
  onDayClick: (d: string) => void
  onEdit: (e: CalendarEvent) => void
  onDelete: (e: CalendarEvent) => void
}) {
  const grid = getMonthGrid(year, month)

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <div className="grid grid-cols-7 gap-px flex-shrink-0">
        {DAY_LABELS.map(l => (
          <div key={l} className="text-center text-[10px] text-gray-400 dark:text-zinc-500 uppercase py-1">{l}</div>
        ))}
        {grid.map((day, i) => {
          if (!day) return <div key={`pad-${i}`} className="min-h-[60px]" />
          const dayEvents = eventsForDay(events, day)
          const isToday = day === today
          const isSelected = day === selectedDay
          const [,, d] = day.split('-')
          return (
            <div key={day}
              onClick={() => onDayClick(day)}
              className={`min-h-[60px] p-1 cursor-pointer rounded transition-colors
                ${isSelected ? 'bg-[#6366f1]/5 ring-1 ring-[#6366f1]/30' : 'hover:bg-gray-50 dark:hover:bg-zinc-800'}`}>
              <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs
                ${isToday ? 'bg-[#6366f1] text-white font-semibold' : 'text-gray-600 dark:text-zinc-400'}`}>
                {parseInt(d)}
              </span>
              <div className="mt-0.5 flex flex-col gap-0.5">
                {dayEvents.slice(0, 2).map(e => (
                  <div key={e.id}
                    className="text-[9px] rounded px-1 truncate text-white"
                    style={{ backgroundColor: e.color || '#6366f1' }}>
                    {eventTime(e)} {e.title}
                  </div>
                ))}
                {dayEvents.length > 2 && (
                  <div className="text-[9px] text-gray-400">+{dayEvents.length - 2}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {selectedDay && (
        <div className="mt-3 border-t border-gray-100 dark:border-zinc-800 pt-3 overflow-y-auto flex-1">
          <p className="text-xs font-medium text-gray-500 dark:text-zinc-400 mb-2">
            {new Date(selectedDay + 'T12:00').toLocaleDateString('fr-FR', {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
          </p>
          <div className="flex flex-col gap-2">
            {eventsForDay(events, selectedDay).map(e => (
              <EventChip key={e.id} event={e} onEdit={onEdit} onDelete={onDelete} />
            ))}
            {eventsForDay(events, selectedDay).length === 0 && (
              <p className="text-xs text-gray-300 dark:text-zinc-600">Aucun événement</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AgendaPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<ViewMode>('week')
  const [cursor, setCursor] = useState(todayISO())
  const [formOpen, setFormOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [defaultDate, setDefaultDate] = useState<string | undefined>(undefined)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const today = todayISO()

  const loadEvents = useCallback(async () => {
    try {
      const data = await api<{ events: CalendarEvent[] }>('/api/events')
      setEvents(data.events)
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadEvents() }, [loadEvents])

  const weekDays = getWeekDays(cursor)
  const [curYear, curMonth] = cursor.split('-').map(Number)

  function navigate(dir: 1 | -1) {
    if (view === 'week') {
      const d = new Date(cursor + 'T12:00')
      d.setDate(d.getDate() + dir * 7)
      setCursor(d.toISOString().slice(0, 10))
    } else {
      const newMonth = curMonth + dir
      const newYear = newMonth < 1 ? curYear - 1 : newMonth > 12 ? curYear + 1 : curYear
      const m = ((newMonth - 1 + 12) % 12) + 1
      setCursor(`${newYear}-${String(m).padStart(2, '0')}-01`)
    }
  }

  function openAdd(date?: string) {
    setDefaultDate(date)
    setEditingEvent(null)
    setFormOpen(true)
  }

  async function saveEvent(data: FormData) {
    const start_at = `${data.date}T${data.time}`
    const payload = {
      title: data.title,
      note: data.note || null,
      start_at,
      duration_minutes: data.duration_minutes,
      color: data.color,
    }
    if (editingEvent) {
      const r = await api<{ event: CalendarEvent }>(`/api/events/${editingEvent.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setEvents(prev => prev.map(e => e.id === editingEvent.id ? r.event : e))
    } else {
      const r = await api<{ event: CalendarEvent }>('/api/events', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setEvents(prev => [...prev, r.event].sort((a, b) => a.start_at.localeCompare(b.start_at)))
    }
    setFormOpen(false)
    setEditingEvent(null)
  }

  async function deleteEvent(event: CalendarEvent) {
    if (!confirm(`Supprimer "${event.title}" ?`)) return
    await api(`/api/events/${event.id}`, { method: 'DELETE' })
    setEvents(prev => prev.filter(e => e.id !== event.id))
  }

  function handleDayClick(day: string) {
    if (view === 'month') {
      setSelectedDay(prev => prev === day ? null : day)
    } else {
      openAdd(day)
    }
  }

  const monthName = new Date(curYear, curMonth - 1, 1).toLocaleDateString('fr-FR', {
    month: 'long', year: 'numeric',
  })

  const weekRange = view === 'week'
    ? `${weekDays[0].slice(8)} – ${weekDays[6].slice(8)} ${new Date(weekDays[0] + 'T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
    : monthName

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  return (
    <div className="flex flex-col h-full overflow-hidden p-4 gap-3">
      {/* Toolbar */}
      <div className="flex items-center gap-2 shrink-0 flex-wrap gap-y-2">
        <div className="flex items-center gap-1">
          <button onClick={() => navigate(-1)}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400">
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-medium text-gray-700 dark:text-zinc-200 min-w-[180px] text-center capitalize">
            {weekRange}
          </span>
          <button onClick={() => navigate(1)}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 dark:text-zinc-400">
            <ChevronRight size={16} />
          </button>
        </div>

        <button onClick={() => setCursor(today)}
          className="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700">
          Aujourd'hui
        </button>

        <div className="flex ml-auto gap-1">
          {(['week', 'month'] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`text-xs px-2.5 py-1 rounded-full transition-colors
                ${view === v ? 'bg-[#6366f1] text-white' : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700'}`}>
              {v === 'week' ? 'Semaine' : 'Mois'}
            </button>
          ))}
        </div>

        <button onClick={() => openAdd()}
          className="flex items-center gap-1.5 bg-[#6366f1] text-white px-3 py-1.5 rounded-lg text-xs hover:bg-[#4f46e5]">
          <Plus size={12} /> Événement
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">{error}</div>
      )}

      {view === 'week' ? (
        <WeekView
          weekDays={weekDays}
          events={events}
          today={today}
          onDayClick={handleDayClick}
          onEdit={(e) => { setEditingEvent(e); setFormOpen(true) }}
          onDelete={deleteEvent}
        />
      ) : (
        <MonthView
          year={curYear}
          month={curMonth}
          events={events}
          today={today}
          selectedDay={selectedDay}
          onDayClick={handleDayClick}
          onEdit={(e) => { setEditingEvent(e); setFormOpen(true) }}
          onDelete={deleteEvent}
        />
      )}

      {formOpen && (
        <EventForm
          initial={editingEvent ?? { defaultDate }}
          onSave={saveEvent}
          onClose={() => { setFormOpen(false); setEditingEvent(null) }}
        />
      )}
    </div>
  )
}
