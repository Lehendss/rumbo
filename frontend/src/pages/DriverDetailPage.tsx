import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import type { Assignment, Driver, Page, Trip } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Badge } from '../components/Badge'
import { LicenseBadge } from '../components/LicenseBadge'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { TripTable } from '../components/TripTable'
import { Card, ErrorMessage } from '../components/ui'
import { formatDate } from '../lib/format'

export function DriverDetailPage() {
  const driverId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const driver = useQuery({
    queryKey: ['drivers', driverId],
    queryFn: () => api<Driver>(`/drivers/${driverId}`),
  })

  if (driver.error) return <ErrorMessage error={driver.error} />
  if (!driver.data) return <p className="text-slate-500">Cargando…</p>
  const d = driver.data

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {d.full_name}
            {!d.active && <Badge>Inactivo</Badge>}
            <LicenseBadge driver={d} />
          </span>
        }
        actions={
          canManage && (
            <Link
              to={`/conductores/${d.id}/editar`}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Editar
            </Link>
          )
        }
      />
      <Card className="max-w-2xl p-6">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
          <Item label="Cédula">
            <span className="font-mono">{d.cedula}</span>
          </Item>
          <Item label="Teléfono">{d.phone || '—'}</Item>
          <Item label="Licencia">Tipo {d.license_type}</Item>
          <Item label="Vence">{formatDate(d.license_expires_on)}</Item>
          <Item label="Sede">{d.base}</Item>
        </dl>
      </Card>
      <DriverAssignments driverId={d.id} />
      <DriverTrips driverId={d.id} />
    </div>
  )
}

function DriverAssignments({ driverId }: { driverId: number }) {
  const assignments = useQuery({
    queryKey: ['drivers', driverId, 'assignments'],
    queryFn: () => api<Assignment[]>(`/drivers/${driverId}/assignments`),
  })

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Vehículos asignados</h2>
      <ErrorMessage error={assignments.error} />
      <Table>
        <thead>
          <tr>
            <Th>Placa</Th>
            <Th>Desde</Th>
            <Th>Hasta</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {assignments.data?.length === 0 && <EmptyRow colSpan={3}>Nunca tuvo un vehículo asignado.</EmptyRow>}
          {assignments.data?.map((assignment) => (
            <tr key={assignment.id}>
              <Td>
                <Link to={`/vehiculos/${assignment.vehicle_id}`} className="font-mono text-teal-700 hover:underline">
                  {assignment.plate}
                </Link>
              </Td>
              <Td>{formatDate(assignment.starts_on)}</Td>
              <Td>{assignment.ends_on ? formatDate(assignment.ends_on) : 'Vigente'}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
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

function DriverTrips({ driverId }: { driverId: number }) {
  const trips = useQuery({
    queryKey: ['trips', { driver: driverId }],
    queryFn: () => api<Page<Trip>>('/trips', { params: { driver_id: driverId } }),
  })

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Viajes</h2>
      <ErrorMessage error={trips.error} />
      <TripTable trips={trips.data?.items} show="driver" />
    </div>
  )
}
