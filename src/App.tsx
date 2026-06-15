import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import HabitsPage from './pages/HabitsPage'
import KanbanPage from './pages/KanbanPage'
import AgendaPage from './pages/AgendaPage'

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden bg-[#fafafa] dark:bg-zinc-950">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Navigate to="/habits" replace />} />
            <Route path="/habits" element={<HabitsPage />} />
            <Route path="/kanban" element={<KanbanPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
