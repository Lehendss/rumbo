import { Tooltip } from '@cloudflare/kumo'
import type { MaintenancePlan } from '../api/types'
import { formatDate, formatDays, formatKm } from '../lib/format'

/** "en 12 días · en 800 km", "hoy", o "hace 3 días" si ya pasó. La fecha y el kilometraje exactos, al pasar el cursor. */
export function NextDue({ plan }: { plan: MaintenancePlan }) {
  const parts: string[] = []
  if (plan.days_left != null) {
    if (plan.days_left === 0) parts.push('hoy')
    else if (plan.days_left > 0) parts.push(`en ${formatDays(plan.days_left)}`)
    else parts.push(`hace ${formatDays(-plan.days_left)}`)
  }
  if (plan.km_left != null) {
    parts.push(plan.km_left >= 0 ? `en ${formatKm(plan.km_left)}` : `pasado por ${formatKm(-plan.km_left)}`)
  }
  const text = parts.join(' · ')

  const exact = [
    plan.next_due_on && `Fecha: ${formatDate(plan.next_due_on)}`,
    plan.next_due_km != null && `Kilometraje: ${formatKm(plan.next_due_km)}`,
  ].filter(Boolean)
  if (exact.length === 0) return <span className="text-kumo-subtle">{text}</span>

  return (
    <Tooltip
      content={exact.join(' · ')}
      render={
        // El subrayado punteado avisa que hay más detalle al pasar el cursor.
        <span
          tabIndex={0}
          className="text-kumo-subtle underline decoration-kumo-line decoration-dotted underline-offset-4"
        />
      }
    >
      {text}
    </Tooltip>
  )
}
