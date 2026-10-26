import type { Trip } from '../api/types'
import { formatDateTime, formatKm } from '../lib/format'
import { Badge } from './Badge'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from './Table'
import { Link } from './ui'

export function TripTable({ trips, show = 'all' }: { trips?: Trip[]; show?: 'all' | 'vehicle' | 'driver' }) {
  const columns = show === 'all' ? 6 : 5
  return (
    <Table>
      <TableHead>
        <Th>Salida</Th>
        {show !== 'vehicle' && <Th>Vehículo</Th>}
        {show !== 'driver' && <Th>Conductor</Th>}
        <Th>Ruta</Th>
        <Th>Llegada</Th>
        <Th className="text-right">Recorrido</Th>
      </TableHead>
      <TableBody>
        {trips === undefined && <LoadingRow colSpan={columns} />}
        {trips?.length === 0 && <EmptyRow colSpan={columns}>Sin viajes registrados.</EmptyRow>}
        {trips?.map((trip) => (
          <Tr key={trip.id}>
            <Td>{formatDateTime(trip.departed_at)}</Td>
            {show !== 'vehicle' && (
              <Td>
                <Link href={`/vehiculos/${trip.vehicle_id}`} className="font-mono">
                  {trip.plate}
                </Link>
              </Td>
            )}
            {show !== 'driver' && (
              <Td>
                <Link href={`/conductores/${trip.driver_id}`}>{trip.driver_name}</Link>
              </Td>
            )}
            <Td>
              {trip.origin} → {trip.destination}
            </Td>
            <Td>{trip.arrived_at ? formatDateTime(trip.arrived_at) : <Badge tone="info">En ruta</Badge>}</Td>
            <Td className="text-right tabular-nums">
              {trip.distance_km === null ? '—' : formatKm(trip.distance_km)}
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  )
}
