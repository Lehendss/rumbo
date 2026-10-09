import { Link } from 'react-router'
import type { Trip } from '../api/types'
import { formatDateTime, formatKm } from '../lib/format'
import { Badge } from './Badge'
import { EmptyRow, Table, Td, Th } from './Table'

export function TripTable({ trips, show = 'all' }: { trips?: Trip[]; show?: 'all' | 'vehicle' | 'driver' }) {
  const columns = show === 'all' ? 6 : 5
  return (
    <Table>
      <thead>
        <tr>
          <Th>Salida</Th>
          {show !== 'vehicle' && <Th>Vehículo</Th>}
          {show !== 'driver' && <Th>Conductor</Th>}
          <Th>Ruta</Th>
          <Th>Llegada</Th>
          <Th className="text-right">Recorrido</Th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {trips === undefined && <EmptyRow colSpan={columns}>Cargando…</EmptyRow>}
        {trips?.length === 0 && <EmptyRow colSpan={columns}>Sin viajes registrados.</EmptyRow>}
        {trips?.map((trip) => (
          <tr key={trip.id}>
            <Td>{formatDateTime(trip.departed_at)}</Td>
            {show !== 'vehicle' && (
              <Td>
                <Link to={`/vehiculos/${trip.vehicle_id}`} className="font-mono text-teal-700 hover:underline">
                  {trip.plate}
                </Link>
              </Td>
            )}
            {show !== 'driver' && (
              <Td>
                <Link to={`/conductores/${trip.driver_id}`} className="hover:underline">
                  {trip.driver_name}
                </Link>
              </Td>
            )}
            <Td>
              {trip.origin} → {trip.destination}
            </Td>
            <Td>{trip.arrived_at ? formatDateTime(trip.arrived_at) : <Badge tone="blue">En ruta</Badge>}</Td>
            <Td className="text-right tabular-nums">
              {trip.distance_km === null ? '—' : formatKm(trip.distance_km)}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
