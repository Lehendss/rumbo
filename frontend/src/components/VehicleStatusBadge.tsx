import type { VehicleStatus } from '../api/types'
import { vehicleStatusLabels } from '../lib/labels'
import { Badge, type Tone } from './Badge'

const statusTones: Record<VehicleStatus, Tone> = {
  active: 'green',
  in_shop: 'amber',
  out_of_service: 'red',
  retired: 'slate',
}

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  return <Badge tone={statusTones[status]}>{vehicleStatusLabels[status]}</Badge>
}
