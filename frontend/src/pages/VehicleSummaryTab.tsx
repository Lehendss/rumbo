import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Assignment, OdometerReading, TimelineItem, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { DescriptionItem, DescriptionList } from '../components/DescriptionList'
import { Button, Card, ErrorMessage, Input, Link, Muted } from '../components/ui'
import { INCIDENT_STATUS, incidentLabel } from '../lib/fleet'
import { formatDate, formatDateTime, formatKm, formatMoney } from '../lib/format'
import { odometerSourceLabels } from '../lib/labels'
import { invalidateFleet, useVehicleOverview } from '../lib/queries'
import { Icon, WearBar } from '../rumbo/components'
import type { IconName } from '../rumbo/icons'
import { useVehicle } from './vehicleContext'

export function VehicleSummaryTab() {
  const vehicle = useVehicle()
  const overview = useVehicleOverview(vehicle.id)
  const assignments = useQuery({
    queryKey: ['vehicles', vehicle.id, 'assignments'],
    queryFn: () => api<Assignment[]>(`/vehicles/${vehicle.id}/assignments`),
  })
  const current = assignments.data?.find((a) => a.ends_on === null)
  const year = overview.data?.year

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Figure icon="km" label="Odómetro" value={formatKm(vehicle.odometer_km)} />
        <Figure
          icon="viajes"
          label="Recorrido en 12 meses"
          value={year ? formatKm(year.km) : '—'}
          note={year?.since_km != null && year.since_at ? `Desde ${formatKm(year.since_km)} el ${formatDate(year.since_at)}` : undefined}
        />
        <Figure
          icon="costo"
          label="Costo por km"
          value={year?.cost_per_km_usd ? perKm.format(Number(year.cost_per_km_usd)) : '—'}
          note={year ? `${formatMoney(year.cost_usd)} de mantenimiento en 12 meses` : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card title="Desgaste">
          {overview.data && overview.data.services.length === 0 && <Muted>Sin planes de mantenimiento.</Muted>}
          <div className="space-y-4">
            {overview.data?.services.map((service) => (
              <WearBar key={service.plan_id} service={service} icon={service.kind === 'tires' ? 'llanta' : 'desgaste'} />
            ))}
          </div>
        </Card>
        <Card title="Lo que le ha pasado">
          {overview.data && overview.data.timeline.length === 0 && <Muted>Nada registrado todavía.</Muted>}
          <ol className="divide-y divide-kumo-hairline">
            {overview.data?.timeline.map((item) => (
              <TimelineRow key={`${item.type}-${item.date}`} item={item} />
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <DescriptionList>
            <DescriptionItem label="Conductor actual">
              {current ? (
                <Link href={`/conductores/${current.driver_id}`}>{current.driver_name}</Link>
              ) : (
                <Muted>Sin asignar</Muted>
              )}
            </DescriptionItem>
            <DescriptionItem label="Registrado en Rumbo">{formatDate(vehicle.created_at)}</DescriptionItem>
          </DescriptionList>
        </Card>
        <OdometerPanel vehicle={vehicle} />
      </div>
    </div>
  )
}

// El costo por km tiene tres decimales: $0,023.
const perKm = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', minimumFractionDigits: 3 })

function Figure({ icon, label, value, note }: { icon: IconName; label: string; value: string; note?: string }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm text-kumo-subtle">
        <Icon name={icon} size={14} />
        {label}
      </p>
      <p className="rb-figure mt-1">{value}</p>
      {note && <p className="mt-1 text-xs text-kumo-subtle">{note}</p>}
    </Card>
  )
}

const ORDER_STATUS: Record<string, string> = { open: 'abierta', in_progress: 'en curso' }

function TimelineRow({ item }: { item: TimelineItem }) {
  let icon: IconName
  let title: ReactNode
  let detail: ReactNode
  if (item.type === 'order') {
    const { order } = item
    icon = 'orden-de-trabajo'
    title = (
      <Link href={`/ordenes/${order.id}`}>
        {order.code} {ORDER_STATUS[order.status] ?? ''} · {order.description}
      </Link>
    )
    detail = [order.priority === 'high' ? 'Prioridad alta' : null, order.assignee_name ?? 'Sin mecánico'].filter(Boolean).join(' · ')
  } else if (item.type === 'incident') {
    const { incident } = item
    icon = incident.incident_kind ?? 'incidente'
    title = (
      <Link href={`/incidentes?id=${incident.id}`}>{incidentLabel(incident.incident_kind, incident.detail)}</Link>
    )
    detail = [incident.place, incident.status ? INCIDENT_STATUS[incident.status].label : null].filter(Boolean).join(' · ')
  } else if (item.type === 'trip') {
    const { trip } = item
    icon = 'viajes'
    title = `${trip.open ? 'En ruta' : 'Último viaje'} · ${trip.origin} → ${trip.destination}`
    detail = [trip.km !== null ? formatKm(trip.km) : null, trip.driver_name].filter(Boolean).join(' · ')
  } else {
    const { record } = item
    icon = 'mantenimiento'
    title = record.kind_label
    detail = `${record.shop} · ${formatKm(record.odometer_km)} · ${formatMoney(record.cost_usd)}`
  }
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-kumo-recessed text-kumo-subtle">
        <Icon name={icon} size={14} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <span className="font-medium text-kumo-strong">{title}</span>
          <span className="shrink-0 text-xs text-kumo-subtle">{formatDate(item.date).slice(0, 5)}</span>
        </div>
        <p className="text-sm text-kumo-subtle">{detail}</p>
      </div>
    </li>
  )
}

function OdometerPanel({ vehicle }: { vehicle: Vehicle }) {
  const canManage = useCanManageFleet()
  const queryClient = useQueryClient()
  const [readingKm, setReadingKm] = useState('')

  const readings = useQuery({
    queryKey: ['vehicles', vehicle.id, 'odometer'],
    queryFn: () => api<OdometerReading[]>(`/vehicles/${vehicle.id}/odometer`),
  })

  const save = useMutation({
    mutationFn: () =>
      api(`/vehicles/${vehicle.id}/odometer`, { method: 'POST', body: { reading_km: Number(readingKm) } }),
    onSuccess: () => {
      setReadingKm('')
      // Cambia el kilometraje: también el estado de los planes de mantenimiento.
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      invalidateFleet(queryClient)
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Card title="Kilometraje">
      {canManage && (
        <form onSubmit={handleSubmit} className="mb-4 space-y-2">
          <ErrorMessage error={save.error} />
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                aria-label="Lectura actual del odómetro (km)"
                type="number"
                min={0}
                required
                placeholder="Lectura actual del odómetro (km)"
                value={readingKm}
                onChange={(e) => setReadingKm(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" loading={save.isPending} className="shrink-0">
              Actualizar
            </Button>
          </div>
        </form>
      )}
      <ErrorMessage error={readings.error} />
      <ul className="divide-y divide-kumo-hairline">
        {readings.data?.slice(0, 8).map((reading) => (
          <li key={reading.id} className="flex justify-between py-2">
            <Muted>
              {formatDateTime(reading.recorded_at)} · {odometerSourceLabels[reading.source]}
            </Muted>
            {formatKm(reading.reading_km)}
          </li>
        ))}
      </ul>
    </Card>
  )
}
