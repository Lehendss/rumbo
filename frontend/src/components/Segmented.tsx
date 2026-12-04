import { Tabs as KumoTabs } from '@cloudflare/kumo'
import type { ReactNode } from 'react'

export type Segment = { value: string; label: ReactNode }

// Kumo no marca una pestaña con valor vacío: «Todos» viaja con este valor.
const ALL = '__todos'

/** Un filtro de pocas opciones, todas a la vista (Todos 38 · Detenidos 2 · …). Un valor vacío es «todos». */
export function Segmented({
  segments,
  value,
  onChange,
  label,
}: {
  segments: Segment[]
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <KumoTabs
      variant="segmented"
      aria-label={label}
      size="sm"
      value={value || ALL}
      onValueChange={(next) => onChange(String(next) === ALL ? '' : String(next))}
      tabs={segments.map((segment) => ({ value: segment.value || ALL, label: segment.label }))}
    />
  )
}

/** La etiqueta de un segmento con su cuenta al lado: «Pendientes 3». */
export function Count({ label, n }: { label: string; n: number | undefined }) {
  return (
    <span className="inline-flex gap-1">
      {label}
      {n !== undefined && <span className="text-kumo-subtle">{n.toLocaleString('es-EC')}</span>}
    </span>
  )
}
