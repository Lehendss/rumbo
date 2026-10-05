import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/context'
import { roleLabels } from '../lib/labels'

const navItems = [
  { to: '/', label: 'Tablero', end: true },
  { to: '/vehiculos', label: 'Vehículos' },
  { to: '/mantenimiento', label: 'Mantenimiento' },
  { to: '/ordenes', label: 'Órdenes de trabajo' },
  { to: '/conductores', label: 'Conductores' },
  { to: '/viajes', label: 'Viajes' },
  { to: '/usuarios', label: 'Usuarios', adminOnly: true },
]

export function Layout() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-slate-200 bg-white">
        <div className="px-5 py-4">
          <span className="text-lg font-semibold text-teal-700">Rumbo</span>
          <p className="text-xs text-slate-400">Transportes Rumbo Austral</p>
        </div>
        <nav className="space-y-1 px-3">
          {navItems.filter((item) => !item.adminOnly || hasRole('admin')).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm ${
                  isActive ? 'bg-teal-50 font-medium text-teal-800' : 'text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-end gap-4 border-b border-slate-200 bg-white px-6 py-3 text-sm">
          <span className="text-slate-600">
            {user?.name}
            {user && <span className="ml-2 text-xs text-slate-400">{roleLabels[user.role]}</span>}
          </span>
          <button onClick={handleLogout} className="text-slate-500 hover:text-slate-800">
            Cerrar sesión
          </button>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
