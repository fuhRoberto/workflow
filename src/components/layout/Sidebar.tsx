import { useState, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { CheckSquare, LayoutDashboard, Calendar, Layers, Moon, Sun } from 'lucide-react'
import type { CalendarEvent } from '../../types'
import { useTheme } from '../../context/ThemeContext'

function todayISO() { return new Date().toISOString().slice(0, 10) }

export default function Sidebar() {
  const [todayCount, setTodayCount] = useState(0)
  const { isDark, toggle } = useTheme()

  useEffect(() => {
    fetch('/api/events')
      .then(r => r.ok ? r.json() : null)
      .then((data: { events: CalendarEvent[] } | null) => {
        if (!data) return
        const today = todayISO()
        setTodayCount(data.events.filter(e => e.start_at.slice(0, 10) === today).length)
      })
      .catch(() => {})
  }, [])

  const nav = [
    { to: '/habits', icon: CheckSquare, label: 'Habitudes', badge: 0 },
    { to: '/kanban', icon: LayoutDashboard, label: 'Tâches', badge: 0 },
    { to: '/agenda', icon: Calendar, label: 'Agenda', badge: todayCount },
  ]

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
        <nav className="flex flex-col gap-0.5 p-2 flex-1">
          {nav.map(({ to, icon: Icon, label, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-50 font-medium'
                    : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-gray-800 dark:hover:text-zinc-200'
                }`
              }
            >
              <Icon size={16} />
              <span className="flex-1">{label}</span>
              {badge > 0 && (
                <span className="text-[10px] bg-[#6366f1] text-white rounded-full px-1.5 py-0.5 font-medium">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-10 flex bg-white dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800">
        {nav.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 flex-1 py-3 text-xs transition-colors duration-150 ${
                isActive ? 'text-[#6366f1]' : 'text-gray-400 dark:text-zinc-500'
              }`
            }
          >
            <div className="relative">
              <Icon size={20} />
              {badge > 0 && (
                <span className="absolute -top-1 -right-2 text-[9px] bg-[#6366f1] text-white rounded-full w-4 h-4 flex items-center justify-center font-medium">
                  {badge}
                </span>
              )}
            </div>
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
