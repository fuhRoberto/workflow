import { NavLink } from 'react-router-dom'
import { CheckSquare, LayoutDashboard, Layers } from 'lucide-react'

const NAV = [
  { to: '/habits', icon: CheckSquare, label: 'Habitudes' },
  { to: '/kanban', icon: LayoutDashboard, label: 'Tâches' },
]

export default function Sidebar() {
  return (
    <>
      <aside className="hidden md:flex flex-col w-56 h-full border-r border-zinc-800 bg-zinc-900 shrink-0">
        <div className="flex items-center gap-2 px-4 py-5 border-b border-zinc-800">
          <Layers size={18} className="text-[#6366f1]" />
          <span className="font-semibold text-sm tracking-tight text-zinc-50">Workflow</span>
        </div>
        <nav className="flex flex-col gap-0.5 p-2 flex-1 overflow-y-auto">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-zinc-800 text-zinc-50 font-medium'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                }`
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-10 flex bg-zinc-900 border-t border-zinc-800">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 flex-1 py-3 text-xs transition-colors duration-150 ${
                isActive ? 'text-[#6366f1]' : 'text-zinc-500'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}
