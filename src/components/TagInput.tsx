import { useRef } from 'react'
import { flushSync } from 'react-dom'

const TAG_PALETTE = [
  'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300',
  'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  'bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300',
  'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300',
]

export function tagColor(tag: string): string {
  let hash = 0
  for (let i = 0; i < tag.length; i++) hash = (hash * 31 + tag.charCodeAt(i)) | 0
  return TAG_PALETTE[Math.abs(hash) % TAG_PALETTE.length]
}

export default function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)

  function addTag(val: string) {
    const t = val.trim().toLowerCase()
    if (t && !tags.includes(t)) onChange([...tags, t])
  }

  return (
    <div>
      <p className="text-xs text-gray-500 dark:text-zinc-400 mb-1">Tags</p>
      <div
        className="flex flex-wrap gap-1.5 min-h-[36px] border border-gray-200 dark:border-zinc-700 rounded-lg px-2 py-1.5 cursor-text bg-white dark:bg-zinc-800 hover:border-gray-300 dark:hover:border-zinc-600 transition-colors"
        onClick={() => inputRef.current?.focus()}
      >
        {tags.map(tag => (
          <span key={tag} className={`flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-full ${tagColor(tag)}`}>
            {tag}
            <button
              type="button"
              onPointerDown={e => e.stopPropagation()}
              onClick={() => onChange(tags.filter(t => t !== tag))}
              className="opacity-60 hover:opacity-100 leading-none"
            >×</button>
          </span>
        ))}
        <input
          ref={inputRef}
          placeholder={tags.length === 0 ? 'Ajouter un tag…' : ''}
          className="flex-1 min-w-[80px] text-xs outline-none bg-transparent text-gray-700 dark:text-zinc-300 placeholder-gray-300 dark:placeholder-zinc-600"
          onKeyDown={(e) => {
            const input = e.target as HTMLInputElement
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              addTag(input.value)
              input.value = ''
            } else if (e.key === 'Backspace' && !input.value && tags.length > 0) {
              onChange(tags.slice(0, -1))
            }
          }}
          onBlur={(e) => {
            if (e.target.value.trim()) {
              flushSync(() => addTag(e.target.value))
              e.target.value = ''
            }
          }}
        />
      </div>
    </div>
  )
}
