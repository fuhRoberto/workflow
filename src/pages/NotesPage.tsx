import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Trash2, X } from 'lucide-react'
import type { Note } from '../types'
import TagInput, { tagColor } from '../components/TagInput'

async function api<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!res.ok) throw new Error(await res.text())
  return res.json() as Promise<T>
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

type NoteFormData = { title: string; body: string; tags: string[] }

function NoteForm({
  initial, onSave, onClose, onDeleteRequest,
}: {
  initial?: Partial<Note>
  onSave: (data: NoteFormData) => Promise<void>
  onClose: () => void
  onDeleteRequest?: () => void
}) {
  const [form, setForm] = useState<NoteFormData>({
    title: initial?.title ?? '',
    body: initial?.body ?? '',
    tags: initial?.tags ?? [],
  })
  const [saving, setSaving] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  function autoResize() {
    const el = bodyRef.current
    if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px' }
  }

  useEffect(() => { autoResize() }, [])

  async function handleSave() {
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-end md:items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-zinc-900 w-full md:max-w-lg md:rounded-xl shadow-xl
        rounded-t-xl max-h-[90vh] overflow-y-auto flex flex-col">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <h2 className="font-semibold text-base text-gray-900 dark:text-zinc-50">
            {initial?.id ? 'Modifier la note' : 'Nouvelle note'}
          </h2>
          <button onClick={onClose} className="text-gray-300 hover:text-gray-500 dark:hover:text-zinc-400">
            <X size={16} />
          </button>
        </div>
        <div className="flex flex-col gap-3 px-5 pb-5">
          <input
            autoFocus
            placeholder="Titre"
            value={form.title}
            onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
          />
          <textarea
            ref={bodyRef}
            placeholder="Contenu"
            value={form.body}
            onChange={(e) => { setForm(f => ({ ...f, body: e.target.value })); autoResize() }}
            rows={4}
            className="border border-gray-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 resize-none overflow-hidden"
          />
          <TagInput tags={form.tags} onChange={(tags) => setForm(f => ({ ...f, tags }))} />
          <div className="flex gap-2 mt-2">
            <button onClick={onClose}
              className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
              Annuler
            </button>
            <button disabled={saving} onClick={handleSave}
              className="flex-1 py-2 rounded-lg bg-[#6366f1] text-white text-sm disabled:opacity-40">
              {saving ? '…' : 'Enregistrer'}
            </button>
          </div>
          {initial?.id && onDeleteRequest && (
            <button onClick={onDeleteRequest}
              className="w-full py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
              <Trash2 size={13} className="inline mr-1" />
              Supprimer cette note
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function NotesPage() {
  const [searchParams] = useSearchParams()
  const tagFilter = searchParams.get('tag') ?? ''

  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<Note | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null)
  const deleteDialogRef = useRef<HTMLDialogElement>(null)

  const loadNotes = useCallback(async () => {
    try {
      const data = await api<{ notes: Note[] }>('/api/notes')
      setNotes(data.notes)
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadNotes() }, [loadNotes])

  async function saveNote(data: NoteFormData) {
    if (editingNote) {
      const r = await api<{ note: Note }>(`/api/notes/${editingNote.id}`, {
        method: 'PUT', body: JSON.stringify(data),
      })
      setNotes(prev => prev.map(n => n.id === editingNote.id ? r.note : n))
    } else {
      const r = await api<{ note: Note }>('/api/notes', {
        method: 'POST', body: JSON.stringify(data),
      })
      setNotes(prev => [r.note, ...prev])
    }
    setFormOpen(false)
    setEditingNote(null)
  }

  function requestDelete(note: Note) {
    setDeleteTarget(note)
    deleteDialogRef.current?.showModal()
  }

  async function confirmDelete() {
    const target = deleteTarget
    if (!target) return
    deleteDialogRef.current?.close()
    await api(`/api/notes/${target.id}`, { method: 'DELETE' })
    setNotes(prev => prev.filter(n => n.id !== target.id))
    setFormOpen(false)
    setEditingNote(null)
    setDeleteTarget(null)
  }

  const filtered = notes.filter(n => {
    const q = searchQuery.toLowerCase()
    const matchSearch = !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    const matchTag = !tagFilter || n.tags.includes(tagFilter)
    return matchSearch && matchTag
  })

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-sm text-gray-400">Chargement…</div>
  )

  return (
    <div className="p-4 md:p-6 pb-24 md:pb-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-zinc-50">Notes</h1>
        <button
          onClick={() => { setEditingNote(null); setFormOpen(true) }}
          className="flex items-center gap-1.5 bg-[#6366f1] text-white px-3 py-1.5 rounded-lg text-sm hover:bg-[#4f46e5]">
          <Plus size={14} /> Ajouter
        </button>
      </div>

      <div className="relative mb-4">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          placeholder="Rechercher…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 dark:border-zinc-700 rounded-lg outline-none focus:border-[#6366f1] bg-white dark:bg-zinc-800 text-gray-900 dark:text-zinc-100"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={12} />
          </button>
        )}
      </div>

      {tagFilter && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-xs text-gray-500 dark:text-zinc-400">Tag :</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${tagColor(tagFilter)}`}>#{tagFilter}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{error}</div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-sm">{searchQuery || tagFilter ? 'Aucune note trouvée.' : "Aucune note pour l'instant."}</p>
          {!searchQuery && !tagFilter && <p className="text-xs mt-1">Commence par en créer une !</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(note => (
            <div
              key={note.id}
              onClick={() => { setEditingNote(note); setFormOpen(true) }}
              className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl p-4 cursor-pointer hover:border-gray-200 dark:hover:border-zinc-700 transition-colors">
              {note.title && (
                <p className="font-medium text-sm text-gray-900 dark:text-zinc-50 mb-1 truncate">{note.title}</p>
              )}
              {note.body && (
                <p className="text-xs text-gray-500 dark:text-zinc-400 line-clamp-2 mb-2">{note.body}</p>
              )}
              {note.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {note.tags.map(tag => (
                    <span key={tag} className={`text-[10px] px-1.5 py-0.5 rounded-full ${tagColor(tag)}`}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-gray-300 dark:text-zinc-600">{formatDate(note.updated_at)}</p>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <NoteForm
          initial={editingNote ?? undefined}
          onSave={saveNote}
          onClose={() => { setFormOpen(false); setEditingNote(null) }}
          onDeleteRequest={editingNote ? () => requestDelete(editingNote) : undefined}
        />
      )}

      <dialog ref={deleteDialogRef}
        className="rounded-xl p-6 w-80 shadow-xl bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-50 backdrop:bg-black/40">
        <h3 className="font-semibold mb-2">Supprimer cette note ?</h3>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mb-5">Cette action est irréversible.</p>
        <div className="flex gap-2">
          <button onClick={() => deleteDialogRef.current?.close()}
            className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800">
            Annuler
          </button>
          <button onClick={confirmDelete}
            className="flex-1 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">
            Supprimer
          </button>
        </div>
      </dialog>
    </div>
  )
}
