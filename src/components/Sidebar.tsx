import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  Users,
  ScrollText,
  Settings,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/requests/new', icon: PlusCircle, label: 'New Request' },
  { to: '/requests', icon: ClipboardList, label: 'Active Requests' },
  { to: '/council', icon: Users, label: 'Agent Council' },
  { to: '/audit', icon: ScrollText, label: 'Audit Log' },
]

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation()

  return (
    <aside
      className={`fixed top-14 left-0 h-[calc(100vh-56px)] bg-white border-r border-gray-200 flex flex-col z-20 transition-all duration-300 ease-in-out ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Nav items */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-hidden">
        {navItems.map(({ to, icon: Icon, label }) => {
          const isActive =
            to === '/requests'
              ? location.pathname === '/requests'
              : location.pathname.startsWith(to)

          return (
            <NavLink
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              className={`flex items-center gap-3 px-2.5 py-2 rounded-md text-sm font-medium transition-colors duration-150 group whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon
                size={18}
                className={`shrink-0 ${isActive ? 'text-indigo-500' : 'text-gray-400 group-hover:text-gray-600'}`}
              />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom section: Settings + collapse toggle */}
      <div className="px-2 py-3 border-t border-gray-100 space-y-0.5">
        <NavLink
          to="/settings"
          title={collapsed ? 'Settings' : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 px-2.5 py-2 rounded-md text-sm font-medium transition-colors duration-150 group whitespace-nowrap ${
              isActive
                ? 'bg-indigo-50 text-indigo-600'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Settings
                size={18}
                className={`shrink-0 ${isActive ? 'text-indigo-500' : 'text-gray-400 group-hover:text-gray-600'}`}
              />
              {!collapsed && <span>Settings</span>}
            </>
          )}
        </NavLink>

        <button
          onClick={onToggle}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-md text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors duration-150 whitespace-nowrap"
        >
          {collapsed ? <ChevronRight size={18} className="shrink-0" /> : <ChevronLeft size={18} className="shrink-0" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  )
}
