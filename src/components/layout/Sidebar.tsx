import { NavLink, useLocation } from 'react-router-dom'
import { CheckSquare, LayoutDashboard, Layers } from 'lucide-react'

const NAV = [
  { to: '/habits', icon: CheckSquare, label: 'Habitudes' },
  { to: '/kanban', icon: LayoutDashboard, label: 'Tâches' },
]

export default function Sidebar() {
  const location = useLocation()
  const isKanban = location.pathname.startsWith('/kanban')

  return (
    <>
      <aside className="hidden md:flex flex-col w-56 h-full border-r border-white/8 bg-[#0e0e12] shrink-0">
        <div className="flex items-center gap-2 px-4 py-5 border-b border-white/8">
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
                    ? 'bg-white/8 text-zinc-50 font-medium'
                    : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200'
                }`
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <nav className="md:hidden fixed left-5 right-5 bottom-3.5 z-20 h-[62px] flex p-1.5 rounded-[26px] bg-[rgba(22,22,27,.72)] backdrop-blur-2xl border border-white/[.09] shadow-[0_20px_44px_-14px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.06)]">
        <div
          className="absolute top-1.5 bottom-1.5 rounded-[20px] bg-[rgba(99,102,241,.22)] backdrop-blur-[10px] border border-white/10"
          style={{ left: isKanban ? '50%' : '6px', width: 'calc(50% - 6px)', transition: 'left .35s cubic-bezier(.16,1,.3,1)' }}
        />
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className="wf-tab flex-1 relative z-[1] flex flex-col items-center justify-center gap-[3px] transition-transform"
          >
            {({ isActive }) => (
              <>
                <Icon size={20} className={isActive ? 'text-[#a5b4fc]' : 'text-[#7a7a82]'} />
                <span className={`text-[10.5px] font-bold ${isActive ? 'text-[#c7cbfb]' : 'text-[#7a7a82]'}`}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
