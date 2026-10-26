import type { MaintenancePlan } from '../api/types'
import { formatDays, formatKm } from '../lib/format'

/** "en 12 días · en 800 km", "hoy", o "hace 3 días" si ya pasó. */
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
  return <span className="text-kumo-subtle">{parts.join(' · ')}</span>
}
