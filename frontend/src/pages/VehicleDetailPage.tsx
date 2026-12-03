import { Banner } from '@cloudflare/kumo'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Outlet, useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import type { FleetVehicle, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { ReportIncidentDialog } from '../components/ReportIncidentDialog'
import { Tabs } from '../components/Tabs'
import { useBreadcrumbs } from '../components/useBreadcrumbs'
import { Button, ErrorMessage, LinkButton, Loading } from '../components/ui'
import { incidentLabel } from '../lib/fleet'
import { formatDate, formatDays, formatTime } from '../lib/format'
import { vehicleTypeLabels } from '../lib/labels'
import { useVehicleOverview } from '../lib/queries'
import { useNow } from '../lib/useLive'
import { Icon, IncidentBadge, PlateChip, VehicleState } from '../rumbo/components'

export function VehicleDetailPage() {
  const vehicleId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [reporting, setReporting] = useState(false)
  const vehicle = useQuery({
    queryKey: ['vehicles', vehicleId],
    queryFn: () => api<Vehicle>(`/vehicles/${vehicleId}`),
  })
  const overview = useVehicleOverview(vehicleId)
  useBreadcrumbs(vehicle.data ? [{ label: vehicle.data.plate }] : [])

  if (vehicle.error) return <ErrorMessage error={vehicle.error} />
  if (!vehicle.data) return <Loading />

  const v = vehicle.data
  const fleet = overview.data?.vehicle
  const base = `/vehiculos/${vehicleId}`
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1>
            <PlateChip plate={v.plate} type={v.type} size="lg" />
          </h1>
          <div>
            <p className="text-lg font-semibold text-kumo-strong">
              {v.make} {v.model} · {v.year}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-kumo-subtle">
              {fleet && <VehicleState state={fleet.state} size="md" />}
              <span>
                {vehicleTypeLabels[v.type]} · {v.base}
                {fleet?.driver && ` · ${fleet.driver.name}`}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {v.status !== 'retired' && (
            <Button icon={<Icon name="incidente" />} onClick={() => setReporting(true)}>
              Reportar incidente
            </Button>
          )}
          {canManage && <LinkButton href={`${base}/editar`}>Editar</LinkButton>}
        </div>
      </div>

      {fleet && <StateBanner vehicle={fleet} />}

      <Tabs
        tabs={[
          { to: base, label: 'Resumen', end: true },
          { to: `${base}/mantenimiento`, label: 'Mantenimiento' },
          { to: `${base}/conductores`, label: 'Conductores' },
          { to: `${base}/ordenes`, label: 'Órdenes de trabajo' },
          { to: `${base}/viajes`, label: 'Viajes' },
        ]}
      />
      <Outlet context={v} />
      <ReportIncidentDialog
        open={reporting}
        onOpenChange={setReporting}
        vehicleId={vehicleId}
        onReported={(incident) => {
          queryClient.invalidateQueries({ queryKey: ['vehicles', vehicleId] })
          navigate(`/incidentes?id=${incident.id}`)
        }}
      />
    </div>
  )
}

/**
 * Lo que hay que saber antes que nada: por qué está detenido o desde cuándo está en el
 * taller, y qué otro servicio vencido conviene hacer en la misma visita.
 */
function StateBanner({ vehicle }: { vehicle: FleetVehicle }) {
  const now = useNow(60_000)
  const order = vehicle.work_order
  const others = vehicle.overdue_services
  if (vehicle.state === 'stopped' && vehicle.incident && vehicle.incident.severity !== 'can_continue') {
    const incident = vehicle.incident
    return (
      <Banner
        variant="error"
        className="mb-5"
        icon={<Icon name="detenido" />}
        title={`Detenido en ${incident.place} desde las ${formatTime(incident.occurred_at)}`}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <IncidentBadge
              kind={incident.incident_kind}
              label={incidentLabel(incident.incident_kind, incident.detail)}
              severity={incident.severity}
            />
            {others.length > 0 && <span>También tiene vencido: {others.join(', ').toLowerCase()}.</span>}
          </span>
        }
        action={
          <LinkButton href={`/incidentes?id=${incident.id}`} variant="primary" size="sm">
            Atender
          </LinkButton>
        }
      />
    )
  }
  if (vehicle.state === 'in_shop' && order) {
    const since = order.started_at ?? order.opened_at
    const days = Math.max(Math.floor((now.getTime() - new Date(since).getTime()) / 86_400_000), 0)
    return (
      <Banner
        variant="alert"
        className="mb-5"
        icon={<Icon name="en-taller" />}
        title={`En el taller desde el ${formatDate(since).slice(0, 5)} · ${order.code} ${order.description}`}
        description={
          <>
            {order.assignee_name ? `${order.assignee_name} lleva ${formatDays(days)} en ella.` : 'Sin mecánico asignado.'}
            {others.length > 0 && ` También tiene vencido: ${others.join(', ').toLowerCase()}.`}
          </>
        }
        action={<LinkButton href={`/ordenes/${order.id}`} size="sm">{`Ver ${order.code}`}</LinkButton>}
      />
    )
  }
  return null
}
