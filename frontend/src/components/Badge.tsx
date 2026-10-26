import { Badge as KumoBadge } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

// Tonos por significado, no por color: así un estado se ve igual en toda la app.
const variants = {
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'info',
  neutral: 'secondary',
} as const

export type Tone = keyof typeof variants

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <KumoBadge variant={variants[tone]}>{children}</KumoBadge>
}
