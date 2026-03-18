import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { NewRequest } from './pages/NewRequest'
import { ActiveRequests } from './pages/ActiveRequests'
import { AgentCouncil } from './pages/AgentCouncil'
import { AuditLog } from './pages/AuditLog'
import { Settings } from './pages/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/requests/new" element={<NewRequest />} />
          <Route path="/requests" element={<ActiveRequests />} />
          <Route path="/council" element={<AgentCouncil />} />
          <Route path="/audit" element={<AuditLog />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
