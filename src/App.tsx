import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import HabitsPage from './pages/HabitsPage'
import KanbanPage from './pages/KanbanPage'

export default function App() {
  return (
    <HashRouter>
      <div className="app-shell">
        <a href="#main-content" className="skip-link" onClick={event => {
          event.preventDefault()
          document.getElementById('main-content')?.focus()
        }}>Aller au contenu</a>
        <Sidebar />
        <main id="main-content" className="app-main" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Navigate to="/habits" replace />} />
            <Route path="/habits" element={<HabitsPage />} />
            <Route path="/kanban" element={<KanbanPage />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}
