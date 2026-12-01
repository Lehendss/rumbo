import {
  BroadcastIcon,
  ClipboardTextIcon,
  IdentificationCardIcon,
  PathIcon,
  SquaresFourIcon,
  TruckIcon,
  UsersIcon,
  WrenchIcon,
  type Icon,
} from '@phosphor-icons/react'
import { matchPath } from 'react-router'

export type NavItem = { to: string; label: string; icon: Icon; end?: boolean }

/** Secciones del menú lateral, agrupadas como se trabajan: la flota y su taller, y la operación diaria. */
export const navGroups: { label?: string; items: NavItem[] }[] = [
  { items: [{ to: '/', label: 'Tablero', icon: SquaresFourIcon, end: true }] },
  {
    label: 'Flota',
    items: [
      { to: '/vehiculos', label: 'Vehículos', icon: TruckIcon },
      { to: '/mantenimiento', label: 'Mantenimiento', icon: WrenchIcon },
      { to: '/ordenes', label: 'Órdenes de trabajo', icon: ClipboardTextIcon },
    ],
  },
  {
    label: 'Operación',
    items: [
      { to: '/en-vivo', label: 'En vivo', icon: BroadcastIcon },
      { to: '/conductores', label: 'Conductores', icon: IdentificationCardIcon },
      { to: '/viajes', label: 'Viajes', icon: PathIcon },
    ],
  },
]

/** Solo para administradores; va aparte, al pie del menú. */
export const adminItem: NavItem = { to: '/usuarios', label: 'Usuarios', icon: UsersIcon }

export function isActive(item: NavItem, pathname: string) {
  return matchPath({ path: item.to, end: item.end ?? false }, pathname) !== null
}

/** La sección del menú a la que pertenece una ruta (la raíz de las migas de pan). */
export function sectionOf(pathname: string) {
  return [...navGroups.flatMap((group) => group.items), adminItem].find((item) => isActive(item, pathname))
}
