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
}

const DAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

function EventForm({
  initial, onSave, onClose,
}: {
  initial?: Partial<CalendarEvent> & { defaultDate?: string }
  onSave: (data: FormData) => Promise<void>
  onClose: () => void
}) {
  const existingDate = initial?.start_at?.slice(0, 10) ?? initial?.defaultDate ?? todayISO()
  const existingTime = initial?.start_at?.slice(11, 16) ?? '09:00'

  const [form, setForm] = useState<FormData>({
    title:            initial?.title ?? '',
    note:             initial?.note ?? '',
    date:             existingDate,
    time:             existingTime,
    duration_minutes: initial?.duration_minutes ?? 60,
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
            {initial?.id ? 'Modifier l\'événement' : 'Nouvel événement'}
          </h2>
          <button onClick={onClose} className="text-gray-300 dark:text-zinc-600 hover:text-gray-500 dark:hover:text-zinc-400"><X size={16} /></button>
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
          <label className="text-xs text-gray-500 dark:text-zinc-400">
            Durée (minutes)
            <input type="number" min={1} max={1440} value={form.duration_minutes}
              onChange={(e) => setForm(f => ({ ...f, duration_minutes: Number(e.target.value) }))}
              className="block mt-1 border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm w-full outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
            />
          </label>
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
  return (
    <div className="group flex items-start gap-1.5 bg-[#6366f1]/10 border border-[#6366f1]/20
      rounded-md px-2 py-1 text-xs">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-[#4f46e5] truncate">{event.title}</p>
        <p className="text-[#6366f1]/60 flex items-center gap-0.5">
          <Clock size={9} />
          {eventTime(event)} → {endTime(event)}
          <span className="ml-1 text-[#6366f1]/40">({formatDuration(event.duration_minutes)})</span>
        </p>
      </div>
      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onEdit(event)}
          className="p-0.5 text-[#6366f1]/40 hover:text-[#6366f1]"><Pencil size={10} /></button>
        <button onClick={() => onDelete(event)}
          className="p-0.5 text-[#6366f1]/40 hover:text-red-400"><Trash2 size={10} /></button>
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
  return (
    <div className="grid grid-cols-7 gap-1 flex-1 overflow-y-auto">
      {weekDays.map((day, i) => {
        const dayEvents = eventsForDay(events, day)
        const isToday = day === today
        const [, , d] = day.split('-')
        return (
          <div key={day} className="flex flex-col min-h-[120px]">
            <div className={`text-center py-1.5 rounded-lg mb-1 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800
              ${isToday ? 'bg-[#6366f1] text-white hover:bg-[#4f46e5] dark:hover:bg-[#4f46e5]' : ''}`}
              onClick={() => onDayClick(day)}>
              <p className={`text-[10px] uppercase ${isToday ? 'text-white/70' : 'text-gray-400 dark:text-zinc-500'}`}>
                {DAY_LABELS[i]}
              </p>
              <p className={`text-sm font-semibold ${isToday ? 'text-white' : 'text-gray-700 dark:text-zinc-200'}`}>
                {parseInt(d)}
              </p>
            </div>
            <div className="flex flex-col gap-1 flex-1">
              {dayEvents.map(e => (
                <EventChip key={e.id} event={e} onEdit={onEdit} onDelete={onDelete} />
              ))}
              <button onClick={() => onDayClick(day)}
                className="text-[10px] text-gray-300 dark:text-zinc-600 hover:text-[#6366f1] text-left px-1 mt-auto">
                + ajouter
              </button>
            </div>
          </div>
        )
      })}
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
      {/* Grid */}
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
                    className="text-[9px] bg-[#6366f1]/10 text-[#4f46e5] rounded px-1 truncate">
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

      {/* Selected day detail */}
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
    if (editingEvent) {
      const r = await api<{ event: CalendarEvent }>(`/api/events/${editingEvent.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: data.title,
          note: data.note || null,
          start_at,
          duration_minutes: data.duration_minutes,
        }),
      })
      setEvents(prev => prev.map(e => e.id === editingEvent.id ? r.event : e))
    } else {
      const r = await api<{ event: CalendarEvent }>('/api/events', {
        method: 'POST',
        body: JSON.stringify({
          title: data.title,
          note: data.note || null,
          start_at,
          duration_minutes: data.duration_minutes,
        }),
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
