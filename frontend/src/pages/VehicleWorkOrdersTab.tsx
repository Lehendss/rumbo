import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { WorkOrder } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { WorkOrderTable } from '../components/WorkOrderTable'
import { ErrorMessage, LinkButton } from '../components/ui'
import { useVehicle } from './vehicleContext'

export function VehicleWorkOrdersTab() {
  const vehicle = useVehicle()
  const canManage = useCanManageFleet()
  const orders = useQuery({
    queryKey: ['work-orders', 'list', { vehicle: vehicle.id }],
    queryFn: () => api<WorkOrder[]>('/work-orders', { params: { vehicle_id: vehicle.id } }),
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
      <WorkOrderTable orders={orders.data} showPlate={false} />
    </div>
  )
}
