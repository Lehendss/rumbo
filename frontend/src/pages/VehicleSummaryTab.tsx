import type { ReactNode } from 'react'
import { Card } from '../components/ui'
import { formatDate, formatKm } from '../lib/format'
import { vehicleTypeLabels } from '../lib/labels'
import { useVehicle } from './vehicleContext'

export function VehicleSummaryTab() {
  const vehicle = useVehicle()

  return (
    <Card className="max-w-2xl p-6">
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
        <Item label="Registrado en Rumbo">{formatDate(vehicle.created_at)}</Item>
      </dl>
    </Card>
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
