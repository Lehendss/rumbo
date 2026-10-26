import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api/client'
import type { Page, WorkOrder } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PAGE_SIZE, Pagination } from '../components/Pagination'
import { WorkOrderTable } from '../components/WorkOrderTable'
import { ErrorMessage, LinkButton } from '../components/ui'
import { useVehicle } from './vehicleContext'

export function VehicleWorkOrdersTab() {
  const vehicle = useVehicle()
  const canManage = useCanManageFleet()
  const [page, setPage] = useState(1)
  const orders = useQuery({
    queryKey: ['work-orders', 'list', { vehicle: vehicle.id }, page],
    queryFn: () => api<Page<WorkOrder>>('/work-orders', { params: { vehicle_id: vehicle.id, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-4">
      {canManage && vehicle.status !== 'retired' && (
        <div className="flex justify-end">
          <LinkButton href={`/ordenes/nueva?vehiculo=${vehicle.id}`} variant="primary">
            Nueva orden
          </LinkButton>
        </div>
      )}
      <ErrorMessage error={orders.error} />
      <div>
        <WorkOrderTable orders={orders.data?.items} showPlate={false} />
        <Pagination data={orders.data} onChange={setPage} />
      </div>
    </div>
  )
}
