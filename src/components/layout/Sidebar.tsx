import { NavLink } from 'react-router-dom'
import { CircleCheck, LayoutDashboard, Layers } from 'lucide-react'

const NAV = [
  { to: '/habits', icon: CircleCheck, label: 'Habitudes' },
  { to: '/kanban', icon: LayoutDashboard, label: 'Tâches' },
]

export default function Sidebar() {
  return (
    <header className="app-header">
      <NavLink to="/habits" className="brand" aria-label="Workflow, accueil">
        <span className="brand-icon"><Layers size={21} strokeWidth={1.7} /></span>
        <span>Workflow<span className="brand-caption">Un peu plus de clarté.</span></span>
      </NavLink>
      <nav className="glass app-navigation" aria-label="Navigation principale">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}>
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <span className="header-date">{new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
    </header>
  )
}
