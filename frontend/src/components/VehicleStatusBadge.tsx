import type { VehicleStatus } from '../api/types'
import { vehicleStatusLabels } from '../lib/labels'
import { Badge, type Tone } from './Badge'

const statusTones: Record<VehicleStatus, Tone> = {
  active: 'success',
  in_shop: 'warning',
  out_of_service: 'danger',
  retired: 'neutral',
}

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  return <Badge tone={statusTones[status]}>{vehicleStatusLabels[status]}</Badge>
}
