import { cn } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

/** Ficha de datos: etiqueta arriba, valor abajo, en columnas. */
export function DescriptionList({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-8 gap-y-4', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>{children}</dl>
  )
}

export function DescriptionItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-kumo-subtle">{label}</dt>
      <dd className="mt-1 text-kumo-strong">{children}</dd>
    </div>
  )
}

/** Una fila de ficha en grilla de dos columnas: etiqueta a la izquierda, valor a la derecha. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-kumo-subtle">{label}</dt>
      <dd className="text-kumo-strong">{children}</dd>
    </>
  )
}
