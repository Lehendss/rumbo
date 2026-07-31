import type { Driver } from '../api/types'
import { todayInEcuador } from '../lib/format'
import { Badge } from './Badge'

const SOON_DAYS = 30

export function LicenseBadge({ driver }: { driver: Driver }) {
  const today = todayInEcuador()
  if (driver.license_expires_on < today) return <Badge tone="red">Licencia vencida</Badge>
  const days = (Date.parse(driver.license_expires_on) - Date.parse(today)) / 86_400_000
  if (days <= SOON_DAYS) return <Badge tone="amber">Vence en {days} días</Badge>
  return null
}
