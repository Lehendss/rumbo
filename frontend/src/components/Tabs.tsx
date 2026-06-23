import { NavLink } from 'react-router'

export type Tab = { to: string; label: string; end?: boolean }

/** Pestañas que son rutas: cada una tiene su URL y se puede compartir. */
export function Tabs({ tabs }: { tabs: Tab[] }) {
  return (
    <nav className="mb-6 flex gap-1 border-b border-slate-200">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `-mb-px border-b-2 px-4 py-2 text-sm ${
              isActive
                ? 'border-teal-700 font-medium text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
