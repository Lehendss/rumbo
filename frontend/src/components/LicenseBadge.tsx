import { Tooltip } from '@cloudflare/kumo'
import type { ReactNode } from 'react'
import type { Driver } from '../api/types'
import { formatDate, formatDays, todayInEcuador } from '../lib/format'
import { Badge } from './Badge'

const SOON_DAYS = 30

export function LicenseBadge({ driver }: { driver: Driver }) {
  const today = todayInEcuador()
  const expires = formatDate(driver.license_expires_on)
  if (driver.license_expires_on < today) {
    return (
      <WithDate content={`Venció el ${expires}`}>
        <Badge tone="danger">Licencia vencida</Badge>
      </WithDate>
    )
  }
  const days = (Date.parse(driver.license_expires_on) - Date.parse(today)) / 86_400_000
  if (days === 0) return <Badge tone="warning">Vence hoy</Badge>
  if (days <= SOON_DAYS) {
    return (
      <WithDate content={`Vence el ${expires}`}>
        <Badge tone="warning">Vence en {formatDays(days)}</Badge>
      </WithDate>
    )
  }
  return null
}

function WithDate({ content, children }: { content: string; children: ReactNode }) {
  return (
    <Tooltip content={content} render={<span tabIndex={0} className="inline-flex" />}>
      {children}
    </Tooltip>
  )
}
