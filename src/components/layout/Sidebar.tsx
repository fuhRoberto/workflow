import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { CheckSquare, LayoutDashboard, FileText, Layers, Moon, Sun, ChevronDown } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { tagColor } from '../TagInput'

type SectionKey = 'habits' | 'kanban' | 'notes'

interface TagSection {
  key: SectionKey
  to: string
  icon: React.ElementType
  label: string
  tags: string[]
  open: boolean
}

async function fetchTags(endpoint: string, field: string): Promise<string[]> {
  try {
    const r = await fetch(endpoint)
    if (!r.ok) return []
    const data = await r.json() as Record<string, unknown[]>
    const items = (data[field] ?? []) as Array<Record<string, unknown>>
    const all: string[] = []
    for (const item of items) {
      const t = item.tags
      if (Array.isArray(t)) all.push(...(t as string[]))
    }
    return [...new Set(all)].sort()
  } catch {
    return []
  }
}

export default function Sidebar() {
  const { isDark, toggle } = useTheme()
  const navigate = useNavigate()
  const [sections, setSections] = useState<TagSection[]>([
    { key: 'habits', to: '/habits', icon: CheckSquare, label: 'Habitudes', tags: [], open: true },
    { key: 'kanban', to: '/kanban', icon: LayoutDashboard, label: 'Tâches', tags: [], open: true },
    { key: 'notes', to: '/notes', icon: FileText, label: 'Notes', tags: [], open: true },
  ])

  useEffect(() => {
    Promise.all([
      fetchTags('/api/habits', 'habits'),
      fetchTags('/api/tasks', 'tasks'),
      fetchTags('/api/notes', 'notes'),
    ]).then(([habitTags, taskTags, noteTags]) => {
      setSections(prev => prev.map((s, i) => ({
        ...s,
        tags: [habitTags, taskTags, noteTags][i],
      })))
    })
  }, [])

  function toggleSection(key: SectionKey) {
    setSections(prev => prev.map(s => s.key === key ? { ...s, open: !s.open } : s))
  }

  function goTag(to: string, tag: string) {
    navigate(`${to}?tag=${encodeURIComponent(tag)}`)
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-56 h-full border-r border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
        <div className="flex items-center gap-2 px-4 py-5 border-b border-gray-100 dark:border-zinc-800">
          <Layers size={18} className="text-[#6366f1]" />
          <span className="font-semibold text-sm tracking-tight text-gray-900 dark:text-zinc-50">Workflow</span>
          <button onClick={toggle} title={isDark ? 'Mode clair' : 'Mode sombre'}
            className="ml-auto p-1.5 rounded-lg text-gray-400 dark:text-zinc-500 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors">
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
        <nav className="flex flex-col gap-0.5 p-2 flex-1 overflow-y-auto">
          {sections.map(({ key, to, icon: Icon, label, tags, open }) => (
            <div key={key}>
              <div className="flex items-center">
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-150 flex-1 ${
                      isActive
                        ? 'bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-50 font-medium'
                        : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-gray-800 dark:hover:text-zinc-200'
                    }`
                  }
                >
                  <Icon size={16} />
                  <span className="flex-1">{label}</span>
                </NavLink>
                {tags.length > 0 && (
                  <button
                    onClick={() => toggleSection(key)}
                    className="p-1.5 text-gray-300 dark:text-zinc-600 hover:text-gray-500 dark:hover:text-zinc-400 transition-colors">
                    <ChevronDown size={12} className={`transition-transform ${open ? '' : '-rotate-90'}`} />
                  </button>
                )}
              </div>
              {open && tags.map(tag => (
                <button
                  key={tag}
                  onClick={() => goTag(to, tag)}
                  className="w-full text-left pl-9 pr-3 py-1 text-xs hover:bg-gray-50 dark:hover:bg-zinc-800 rounded transition-colors">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tagColor(tag)}`}>#{tag}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-10 flex bg-white dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800">
        {sections.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 flex-1 py-3 text-xs transition-colors duration-150 ${
                isActive ? 'text-[#6366f1]' : 'text-gray-400 dark:text-zinc-500'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
        <button onClick={toggle}
          className="flex flex-col items-center gap-1 flex-1 py-3 text-xs text-gray-400 dark:text-zinc-500">
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
          <span>{isDark ? 'Clair' : 'Sombre'}</span>
        </button>
      </nav>
    </>
  )
}
