import { Sidebar, useSidebar } from '@cloudflare/kumo'
import {
  ClipboardTextIcon,
  IdentificationCardIcon,
  PathIcon,
  SignOutIcon,
  SquaresFourIcon,
  TruckIcon,
  UsersIcon,
  WrenchIcon,
} from '@phosphor-icons/react'
import { Outlet, matchPath, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/context'
import { roleLabels } from '../lib/labels'
import { Button } from './ui'

const navItems = [
  { to: '/', label: 'Tablero', icon: SquaresFourIcon, end: true },
  { to: '/vehiculos', label: 'Vehículos', icon: TruckIcon },
  { to: '/mantenimiento', label: 'Mantenimiento', icon: WrenchIcon },
  { to: '/ordenes', label: 'Órdenes de trabajo', icon: ClipboardTextIcon },
  { to: '/conductores', label: 'Conductores', icon: IdentificationCardIcon },
  { to: '/viajes', label: 'Viajes', icon: PathIcon },
  { to: '/usuarios', label: 'Usuarios', icon: UsersIcon, adminOnly: true },
]

export function Layout() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <Sidebar.Provider collapsible="icon">
      <Sidebar className="sticky top-0 h-svh">
        <Sidebar.Header>
          <div className="min-w-0 px-1 group-data-[state=collapsed]/sidebar:hidden">
            <p className="font-semibold text-kumo-strong">Rumbo</p>
            <p className="truncate text-xs text-kumo-subtle">Transportes Rumbo Austral</p>
          </div>
        </Sidebar.Header>
        <Sidebar.Content>
          <Sidebar.Group>
            <Sidebar.Menu>
              {navItems
                .filter((item) => !item.adminOnly || hasRole('admin'))
                .map((item) => (
                  <Sidebar.MenuButton
                    key={item.to}
                    href={item.to}
                    icon={item.icon}
                    tooltip={item.label}
                    active={matchPath({ path: item.to, end: item.end ?? false }, pathname) !== null}
                  >
                    {item.label}
                  </Sidebar.MenuButton>
                ))}
            </Sidebar.Menu>
          </Sidebar.Group>
        </Sidebar.Content>
        <Sidebar.Footer>
          {user && (
            <div className="min-w-0 flex-1 leading-tight group-data-[state=collapsed]/sidebar:hidden">
              <p className="truncate text-sm text-kumo-strong">{user.name}</p>
              <p className="text-xs text-kumo-subtle">{roleLabels[user.role]}</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            shape="square"
            icon={SignOutIcon}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            onClick={handleLogout}
          />
        </Sidebar.Footer>
      </Sidebar>
      <div className="min-w-0 flex-1">
        {/* Misma altura y borde que la cabecera del menú lateral (Sidebar.Header): las dos líneas coinciden. */}
        <header className="flex h-[58px] items-center border-b border-kumo-line bg-kumo-base px-4">
          <SidebarToggle />
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </Sidebar.Provider>
  )
}

function SidebarToggle() {
  const { open } = useSidebar()
  return <Sidebar.Trigger aria-label={open ? 'Contraer menú' : 'Expandir menú'} />
}
