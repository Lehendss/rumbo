import type { Driver } from '../api/types'
import { formatDays, todayInEcuador } from '../lib/format'
import { Badge } from './Badge'

const SOON_DAYS = 30

export function LicenseBadge({ driver }: { driver: Driver }) {
  const today = todayInEcuador()
  if (driver.license_expires_on < today) return <Badge tone="danger">Licencia vencida</Badge>
  const days = (Date.parse(driver.license_expires_on) - Date.parse(today)) / 86_400_000
  if (days === 0) return <Badge tone="warning">Vence hoy</Badge>
  if (days <= SOON_DAYS) return <Badge tone="warning">Vence en {formatDays(days)}</Badge>
  return null
}
