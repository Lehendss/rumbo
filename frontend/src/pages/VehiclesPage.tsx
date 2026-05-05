import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../api/client'
import { useCanManageFleet } from '../auth/context'
import type { Vehicle } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { VehicleStatusBadge } from '../components/VehicleStatusBadge'
import { ErrorMessage } from '../components/ui'
import { formatKm } from '../lib/format'
import { vehicleTypeLabels } from '../lib/labels'

export function VehiclesPage() {
  const canManage = useCanManageFleet()
  const vehicles = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => api<Vehicle[]>('/vehicles'),
  })

  return (
    <div>
      <PageHeader
        title="Vehículos"
        actions={
          canManage && (
            <Link
              to="/vehiculos/nuevo"
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Nuevo vehículo
            </Link>
          )
        }
      />
      <ErrorMessage error={vehicles.error} />
      <Table>
        <thead>
          <tr>
            <Th>Placa</Th>
            <Th>Vehículo</Th>
            <Th>Año</Th>
            <Th>Tipo</Th>
            <Th>Sede</Th>
            <Th className="text-right">Kilometraje</Th>
            <Th>Estado</Th>
            <Th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {vehicles.isPending && <EmptyRow colSpan={8}>Cargando…</EmptyRow>}
          {vehicles.data?.length === 0 && <EmptyRow colSpan={8}>No hay vehículos registrados.</EmptyRow>}
          {vehicles.data?.map((vehicle) => (
            <tr key={vehicle.id} className="hover:bg-slate-50">
              <Td>
                {canManage ? (
                  <Link to={`/vehiculos/${vehicle.id}/editar`} className="font-mono font-medium text-teal-700 hover:underline">
                    {vehicle.plate}
                  </Link>
                ) : (
                  <span className="font-mono font-medium">{vehicle.plate}</span>
                )}
              </Td>
              <Td>
                {vehicle.make} {vehicle.model}
              </Td>
              <Td>{vehicle.year}</Td>
              <Td>{vehicleTypeLabels[vehicle.type]}</Td>
              <Td>{vehicle.base}</Td>
              <Td className="text-right tabular-nums">{formatKm(vehicle.odometer_km)}</Td>
              <Td>
                <VehicleStatusBadge status={vehicle.status} />
              </Td>
              <Td className="text-right">
                <Link to={`/vehiculos/${vehicle.id}/mantenimiento`} className="text-sm text-teal-700 hover:underline">
                  Mantenimiento
                </Link>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
