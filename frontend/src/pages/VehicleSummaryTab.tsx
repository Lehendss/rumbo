import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { Assignment, OdometerReading, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { DescriptionItem, DescriptionList } from '../components/DescriptionList'
import { Button, Card, ErrorMessage, Input, Link, Muted } from '../components/ui'
import { formatDate, formatDateTime, formatKm } from '../lib/format'
import { odometerSourceLabels, vehicleTypeLabels } from '../lib/labels'
import { useVehicle } from './vehicleContext'

export function VehicleSummaryTab() {
  const vehicle = useVehicle()
  const assignments = useQuery({
    queryKey: ['vehicles', vehicle.id, 'assignments'],
    queryFn: () => api<Assignment[]>(`/vehicles/${vehicle.id}/assignments`),
  })
  const current = assignments.data?.find((a) => a.ends_on === null)

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <DescriptionList>
          <DescriptionItem label="Placa">
            <span className="font-mono">{vehicle.plate}</span>
          </DescriptionItem>
          <DescriptionItem label="Marca y modelo">
            {vehicle.make} {vehicle.model}
          </DescriptionItem>
          <DescriptionItem label="Año">{vehicle.year}</DescriptionItem>
          <DescriptionItem label="Tipo">{vehicleTypeLabels[vehicle.type]}</DescriptionItem>
          <DescriptionItem label="Sede">{vehicle.base}</DescriptionItem>
          <DescriptionItem label="Kilometraje">{formatKm(vehicle.odometer_km)}</DescriptionItem>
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
            <span className="tabular-nums">{formatKm(reading.reading_km)}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
