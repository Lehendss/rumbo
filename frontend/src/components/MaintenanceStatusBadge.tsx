import type { MaintenanceStatus } from '../api/types'
import { maintenanceStatusLabels } from '../lib/labels'
import { Badge, type Tone } from './Badge'

const statusTones: Record<MaintenanceStatus, Tone> = {
  ok: 'success',
  due_soon: 'warning',
  overdue: 'danger',
}

export function MaintenanceStatusBadge({ status }: { status: MaintenanceStatus }) {
  return <Badge tone={statusTones[status]}>{maintenanceStatusLabels[status]}</Badge>
}
