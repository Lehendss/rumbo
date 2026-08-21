import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Assignment, OdometerReading, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Button, Card, ErrorMessage, Input } from '../components/ui'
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
      <Card className="p-6">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
          <Item label="Placa">
            <span className="font-mono">{vehicle.plate}</span>
          </Item>
          <Item label="Marca y modelo">
            {vehicle.make} {vehicle.model}
          </Item>
          <Item label="Año">{vehicle.year}</Item>
          <Item label="Tipo">{vehicleTypeLabels[vehicle.type]}</Item>
          <Item label="Sede">{vehicle.base}</Item>
          <Item label="Kilometraje">{formatKm(vehicle.odometer_km)}</Item>
          <Item label="Conductor actual">
            {current ? (
              <Link to={`/conductores/${current.driver_id}`} className="text-teal-700 hover:underline">
                {current.driver_name}
              </Link>
            ) : (
              <span className="text-slate-400">Sin asignar</span>
            )}
          </Item>
          <Item label="Registrado en Rumbo">{formatDate(vehicle.created_at)}</Item>
        </dl>
      </Card>
      <OdometerPanel vehicle={vehicle} />
    </div>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</dt>
      <dd className="mt-1 text-slate-800">{children}</dd>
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
    <Card className="p-6">
      <h2 className="mb-4 font-semibold">Kilometraje</h2>
      {canManage && (
        <form onSubmit={handleSubmit} className="mb-4 space-y-2">
          <ErrorMessage error={save.error} />
          <div className="flex gap-2">
            <Input
              type="number"
              min={0}
              required
              placeholder="Lectura actual del odómetro (km)"
              value={readingKm}
              onChange={(e) => setReadingKm(e.target.value)}
            />
            <Button type="submit" disabled={save.isPending} className="shrink-0">
              Actualizar
            </Button>
          </div>
        </form>
      )}
      <ErrorMessage error={readings.error} />
      <ul className="divide-y divide-slate-100 text-sm">
        {readings.data?.slice(0, 8).map((reading) => (
          <li key={reading.id} className="flex justify-between py-2">
            <span className="text-slate-500">
              {formatDateTime(reading.recorded_at)} · {odometerSourceLabels[reading.source]}
            </span>
            <span className="tabular-nums">{formatKm(reading.reading_km)}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
