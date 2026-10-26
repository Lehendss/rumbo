import type { Priority, WorkOrderStatus } from '../api/types'
import { priorityLabels, workOrderStatusLabels } from '../lib/labels'
import { Badge, type Tone } from './Badge'

const statusTones: Record<WorkOrderStatus, Tone> = {
  open: 'info',
  in_progress: 'warning',
  completed: 'success',
  cancelled: 'neutral',
}

const priorityTones: Record<Priority, Tone> = {
  low: 'neutral',
  medium: 'info',
  high: 'danger',
}

export function WorkOrderStatusBadge({ status }: { status: WorkOrderStatus }) {
  return <Badge tone={statusTones[status]}>{workOrderStatusLabels[status]}</Badge>
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={priorityTones[priority]}>{priorityLabels[priority]}</Badge>
}
