import { NavLink } from 'react-router-dom'
import { CircleCheck, LayoutDashboard } from 'lucide-react'

const NAV = [
  { to: '/habits', icon: CircleCheck, label: 'Habitudes' },
  { to: '/kanban', icon: LayoutDashboard, label: 'Tâches' },
]

export default function Sidebar() {
  return (
    <header className="app-header">
      <nav className="glass app-navigation" aria-label="Navigation principale">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}>
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </header>
  )
}
