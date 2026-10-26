import { Tabs as KumoTabs } from '@cloudflare/kumo'
import { NavLink, matchPath, useLocation } from 'react-router'

export type Tab = { to: string; label: string; end?: boolean }

const labels = { scrollStart: 'Ver pestañas anteriores', scrollEnd: 'Ver más pestañas' }

/** Pestañas que son rutas: cada una tiene su URL y se puede compartir. */
export function Tabs({ tabs }: { tabs: Tab[] }) {
  const { pathname } = useLocation()
  const active = tabs.find((tab) => matchPath({ path: tab.to, end: tab.end ?? false }, pathname))

  return (
    <KumoTabs
      variant="underline"
      className="mb-6"
      labels={labels}
      value={active?.to}
      tabs={tabs.map((tab) => ({
        value: tab.to,
        label: tab.label,
        render: <NavLink to={tab.to} end={tab.end} />,
        nativeButton: false,
      }))}
    />
  )
}
