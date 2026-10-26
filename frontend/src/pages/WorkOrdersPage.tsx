import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api/client'
import type { WorkOrder, WorkOrderStatus } from '../api/types'
import { useAuth, useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { WorkOrderTable } from '../components/WorkOrderTable'
import { ErrorMessage, LinkButton, Select } from '../components/ui'
import { toOptions, workOrderStatusLabels } from '../lib/labels'

const statusOptions = [{ value: '', label: 'Todos los estados' }, ...toOptions(workOrderStatusLabels)]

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
            <LinkButton href="/ordenes/nueva" variant="primary">
              Nueva orden
            </LinkButton>
          )
        }
      />
      <div className="mb-4">
        <Select
          aria-label="Estado"
          className="w-48"
          value={status}
          onChange={(value) => setStatus(value as WorkOrderStatus | '')}
          options={statusOptions}
        />
      </div>
      <ErrorMessage error={orders.error} />
      <WorkOrderTable orders={orders.data} />
    </div>
  )
}
