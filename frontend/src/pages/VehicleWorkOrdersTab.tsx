import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { WorkOrder } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { WorkOrderTable } from '../components/WorkOrderTable'
import { ErrorMessage } from '../components/ui'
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
          <Link
            to={`/ordenes/nueva?vehiculo=${vehicle.id}`}
            className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Nueva orden
          </Link>
        </div>
      )}
      <ErrorMessage error={orders.error} />
      <WorkOrderTable orders={orders.data} showPlate={false} />
    </div>
  )
}
