import type { LinkComponentProps } from '@cloudflare/kumo'
import { forwardRef } from 'react'
import { Link } from 'react-router'

/** Los enlaces de Kumo (Link, LinkButton, el menú lateral) navegan con React Router. */
export const AppLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(function AppLink(
  { href, to, ...props },
  ref,
) {
  const destination = href ?? to ?? ''
  if (/^[a-z]+:/i.test(destination)) return <a ref={ref} href={destination} {...props} />
  return <Link ref={ref} to={destination} {...props} />
})
