import type { Priority, WorkOrderStatus } from '../api/types'
import { priorityLabels, workOrderStatusLabels } from '../lib/labels'
import { Badge, type Tone } from './Badge'

const statusTones: Record<WorkOrderStatus, Tone> = {
  open: 'neutral',
  in_progress: 'warning',
  completed: 'success',
  cancelled: 'neutral',
}

export function WorkOrderStatusBadge({ status }: { status: WorkOrderStatus }) {
  return <Badge tone={statusTones[status]}>{workOrderStatusLabels[status]}</Badge>
}

/** La prioridad va como texto; solo la alta se destaca. */
export function PriorityLabel({ priority }: { priority: Priority }) {
  if (priority === 'high') return <span className="font-medium text-kumo-danger">{priorityLabels[priority]}</span>
  return <>{priorityLabels[priority]}</>
}
