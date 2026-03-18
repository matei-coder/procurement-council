import { useLocation } from 'react-router-dom'
import { Bell, Zap } from 'lucide-react'

const routeTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/requests/new': 'New Request',
  '/requests': 'Active Requests',
  '/council': 'Agent Council',
  '/audit': 'Audit Log',
  '/settings': 'Settings',
}

function getTitle(pathname: string): string {
  return routeTitles[pathname] ?? 'ProcureAI'
}

export function Navbar() {
  const location = useLocation()
  const title = getTitle(location.pathname)

  return (
    <header className="fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 flex items-center px-4 z-30">
      {/* Logo */}
      <div className="flex items-center gap-2 w-60 shrink-0">
        <div className="w-7 h-7 rounded-md bg-indigo-500 flex items-center justify-center">
          <Zap size={14} className="text-white" fill="white" />
        </div>
        <span className="font-semibold text-gray-900 text-sm tracking-tight">ProcureAI</span>
      </div>

      {/* Page title — centered */}
      <div className="flex-1 flex justify-center">
        <span className="text-sm font-medium text-gray-700">{title}</span>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-3 w-60 justify-end">
        <button className="relative p-1.5 rounded-md hover:bg-gray-100 transition-colors">
          <Bell size={18} className="text-gray-400" />
          <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-indigo-500 rounded-full" />
        </button>

        {/* User avatar */}
        <button className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-semibold hover:bg-indigo-600 transition-colors">
          JD
        </button>
      </div>
    </header>
  )
}
