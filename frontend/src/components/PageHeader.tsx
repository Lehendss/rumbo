import { Text } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

export function PageHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <Text variant="heading" size="lg" as="h1">
        <span className="flex items-center gap-3 text-2xl">{title}</span>
      </Text>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}
