import { useRef } from 'react'
import { flushSync } from 'react-dom'

const TAG_PALETTE = [
  'bg-[rgba(59,130,246,0.16)] text-[#93c5fd]',
  'bg-[rgba(168,85,247,0.16)] text-[#d8b4fe]',
  'bg-[rgba(34,197,94,0.16)] text-[#86efac]',
  'bg-[rgba(249,115,22,0.16)] text-[#fdba74]',
  'bg-[rgba(236,72,153,0.16)] text-[#f9a8d4]',
  'bg-[rgba(20,184,166,0.16)] text-[#5eead4]',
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
      <p className="text-xs text-zinc-400 mb-1">Tags</p>
      <div
        className="flex flex-wrap gap-1.5 min-h-[36px] border border-zinc-700 rounded-lg px-2 py-1.5 cursor-text bg-zinc-800 hover:border-zinc-600 transition-colors"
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
          className="flex-1 min-w-[80px] text-xs outline-none bg-transparent text-zinc-300 placeholder-zinc-600"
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
