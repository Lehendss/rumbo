import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { WorkOrder, WorkOrderStatus } from '../api/types'
import { useAuth, useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { WorkOrderTable } from '../components/WorkOrderTable'
import { ErrorMessage, Select } from '../components/ui'
import { workOrderStatusLabels } from '../lib/labels'

export function WorkOrdersPage() {
  const { hasRole } = useAuth()
  const canManage = useCanManageFleet()
  const [status, setStatus] = useState<WorkOrderStatus | ''>('')

  const orders = useQuery({
    queryKey: ['work-orders', 'list', status],
    queryFn: () => api<WorkOrder[]>('/work-orders', { params: { status } }),
  })

  return (
    <div>
      <PageHeader
        title={hasRole('mechanic') ? 'Mis órdenes de trabajo' : 'Órdenes de trabajo'}
        actions={
          canManage && (
            <Link
              to="/ordenes/nueva"
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Nueva orden
            </Link>
          )
        }
      />
      <div className="mb-4">
        <Select className="max-w-48" value={status} onChange={(e) => setStatus(e.target.value as WorkOrderStatus | '')}>
          <option value="">Todos los estados</option>
          {Object.entries(workOrderStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      <ErrorMessage error={orders.error} />
      <WorkOrderTable orders={orders.data} />
    </div>
  )
}
