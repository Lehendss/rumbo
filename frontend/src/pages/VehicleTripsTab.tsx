import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import type { Page, Trip } from '../api/types'
import { TripTable } from '../components/TripTable'
import { ErrorMessage, Muted } from '../components/ui'
import { useVehicle } from './vehicleContext'

export function VehicleTripsTab() {
  const vehicle = useVehicle()
  const trips = useQuery({
    queryKey: ['trips', { vehicle: vehicle.id }],
    queryFn: () => api<Page<Trip>>('/trips', { params: { vehicle_id: vehicle.id } }),
  })

  return (
    <div>
      <ErrorMessage error={trips.error} />
      <TripTable trips={trips.data?.items} show="vehicle" />
      {trips.data && trips.data.total > trips.data.items.length && (
        <p className="mt-2">
          <Muted>
            Últimos {trips.data.items.length} de {trips.data.total} viajes.
          </Muted>
        </p>
      )}
    </div>
  )
}
