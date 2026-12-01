import { Text } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

export function PageHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <Text variant="heading" size="lg" as="h1">
        <span className="flex items-center gap-3 text-2xl whitespace-nowrap">{title}</span>
      </Text>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
