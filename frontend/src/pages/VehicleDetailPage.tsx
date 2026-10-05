import { useQuery } from '@tanstack/react-query'
import { Link, Outlet, useParams } from 'react-router'
import { api } from '../api/client'
import type { Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { Tabs } from '../components/Tabs'
import { VehicleStatusBadge } from '../components/VehicleStatusBadge'
import { ErrorMessage } from '../components/ui'

export function VehicleDetailPage() {
  const vehicleId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const vehicle = useQuery({
    queryKey: ['vehicles', vehicleId],
    queryFn: () => api<Vehicle>(`/vehicles/${vehicleId}`),
  })

  if (vehicle.error) return <ErrorMessage error={vehicle.error} />
  if (!vehicle.data) return <p className="text-slate-500">Cargando…</p>

  const base = `/vehiculos/${vehicleId}`
  return (
    <div>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <span className="font-mono">{vehicle.data.plate}</span>
            <span className="text-lg font-normal text-slate-500">
              {vehicle.data.make} {vehicle.data.model}
            </span>
            <VehicleStatusBadge status={vehicle.data.status} />
          </span>
        }
        actions={
          canManage && (
            <Link
              to={`${base}/editar`}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Editar
            </Link>
          )
        }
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
