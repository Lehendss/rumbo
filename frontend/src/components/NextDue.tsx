import type { MaintenancePlan } from '../api/types'
import { formatKm } from '../lib/format'

/** "en 12 días · en 800 km", o "hace 3 días" si ya pasó. */
export function NextDue({ plan }: { plan: MaintenancePlan }) {
  const parts: string[] = []
  if (plan.days_left != null) {
    parts.push(plan.days_left >= 0 ? `en ${plan.days_left} días` : `hace ${-plan.days_left} días`)
  }
  if (plan.km_left != null) {
    parts.push(plan.km_left >= 0 ? `en ${formatKm(plan.km_left)}` : `pasado por ${formatKm(-plan.km_left)}`)
  }
  return <span className="text-slate-600">{parts.join(' · ')}</span>
}
