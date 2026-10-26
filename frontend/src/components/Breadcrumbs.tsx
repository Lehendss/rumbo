import { Breadcrumbs as KumoBreadcrumbs } from '@cloudflare/kumo'
import { Fragment, useContext, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { sectionOf } from './nav'
import { SetTrail, Trail, type Crumb } from './useBreadcrumbs'

export function BreadcrumbsProvider({ children }: { children: ReactNode }) {
  const [trail, setTrail] = useState<Crumb[]>([])
  return (
    <SetTrail.Provider value={setTrail}>
      <Trail.Provider value={trail}>{children}</Trail.Provider>
    </SetTrail.Provider>
  )
}

/** Las migas de pan de la barra superior: la sección del menú y, debajo, lo que agregó la pantalla. */
export function TopbarBreadcrumbs() {
  const trail = useContext(Trail)
  const section = sectionOf(useLocation().pathname)
  const crumbs: Crumb[] = section ? [{ label: section.label, href: section.to }, ...trail] : trail
  if (crumbs.length === 0) return null

  return (
    <KumoBreadcrumbs size="sm">
      {crumbs.map((crumb, i) =>
        i === crumbs.length - 1 ? (
          <KumoBreadcrumbs.Current key={i}>{crumb.label}</KumoBreadcrumbs.Current>
        ) : (
          <Fragment key={i}>
            {crumb.href ? (
              <KumoBreadcrumbs.Link href={crumb.href}>{crumb.label}</KumoBreadcrumbs.Link>
            ) : (
              <span>{crumb.label}</span>
            )}
            <KumoBreadcrumbs.Separator />
          </Fragment>
        ),
      )}
    </KumoBreadcrumbs>
  )
}
