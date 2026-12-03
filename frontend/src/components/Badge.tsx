import { Badge as KumoBadge } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

// Estado al estilo de Kumo: texto neutro con contorno fino y un punto de color. El color dice
// el significado (bien, atención, problema); lo normal y lo que no requiere acción va en gris.
const variants = {
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'info',
  neutral: 'neutral',
} as const

export type Tone = keyof typeof variants

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <KumoBadge variant={variants[tone]} appearance="dot" className={className}>
      {children}
    </KumoBadge>
  )
}
