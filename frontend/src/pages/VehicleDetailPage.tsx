import { useQuery } from '@tanstack/react-query'
import { Outlet, useParams } from 'react-router'
import { api } from '../api/client'
import type { Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { useBreadcrumbs } from '../components/useBreadcrumbs'
import { PageHeader } from '../components/PageHeader'
import { Tabs } from '../components/Tabs'
import { VehicleStatusBadge } from '../components/VehicleStatusBadge'
import { ErrorMessage, LinkButton, Loading } from '../components/ui'

export function VehicleDetailPage() {
  const vehicleId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const vehicle = useQuery({
    queryKey: ['vehicles', vehicleId],
    queryFn: () => api<Vehicle>(`/vehicles/${vehicleId}`),
  })
  useBreadcrumbs(vehicle.data ? [{ label: vehicle.data.plate }] : [])

  if (vehicle.error) return <ErrorMessage error={vehicle.error} />
  if (!vehicle.data) return <Loading />

  const base = `/vehiculos/${vehicleId}`
  return (
    <div>
      <PageHeader
        title={
          <>
            <span className="font-mono">{vehicle.data.plate}</span>
            <span className="text-lg font-normal text-kumo-subtle">
              {vehicle.data.make} {vehicle.data.model}
            </span>
            <VehicleStatusBadge status={vehicle.data.status} />
          </>
        }
        actions={canManage && <LinkButton href={`${base}/editar`}>Editar</LinkButton>}
      />
      <Tabs
        tabs={[
          { to: base, label: 'Resumen', end: true },
          { to: `${base}/mantenimiento`, label: 'Mantenimiento' },
          { to: `${base}/conductores`, label: 'Conductores' },
          { to: `${base}/ordenes`, label: 'Órdenes de trabajo' },
          { to: `${base}/viajes`, label: 'Viajes' },
        ]}
      />
      <Outlet context={vehicle.data} />
    </div>
  )
}
