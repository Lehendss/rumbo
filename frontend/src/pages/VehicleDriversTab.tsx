import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Assignment, Driver, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { formatDate, todayInEcuador } from '../lib/format'
import { useVehicle } from './vehicleContext'

export function VehicleDriversTab() {
  const vehicle = useVehicle()
  const canManage = useCanManageFleet()
  const queryClient = useQueryClient()

  const assignments = useQuery({
    queryKey: ['vehicles', vehicle.id, 'assignments'],
    queryFn: () => api<Assignment[]>(`/vehicles/${vehicle.id}/assignments`),
  })
  const current = assignments.data?.find((a) => a.ends_on === null)

  const endAssignment = useMutation({
    mutationFn: (id: number) => api(`/assignments/${id}/end`, { method: 'POST', body: {} }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      queryClient.invalidateQueries({ queryKey: ['drivers'] })
    },
  })

  return (
    <div className="space-y-6">
      <ErrorMessage error={assignments.error ?? endAssignment.error} />
      <Card className="flex items-center justify-between p-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">Conductor actual</p>
          {current ? (
            <p className="mt-1 text-lg">
              <Link to={`/conductores/${current.driver_id}`} className="text-teal-700 hover:underline">
                {current.driver_name}
              </Link>
              <span className="ml-2 text-sm text-slate-500">desde {formatDate(current.starts_on)}</span>
            </p>
          ) : (
            <p className="mt-1 text-slate-500">Sin conductor asignado</p>
          )}
        </div>
        {canManage && current && (
          <Button variant="secondary" onClick={() => endAssignment.mutate(current.id)}>
            Terminar asignación
          </Button>
        )}
      </Card>
      {canManage && vehicle.status !== 'retired' && <AssignForm vehicle={vehicle} />}
      <div>
        <h2 className="mb-3 text-lg font-semibold">Historial</h2>
        <Table>
          <thead>
            <tr>
              <Th>Conductor</Th>
              <Th>Desde</Th>
              <Th>Hasta</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assignments.data?.length === 0 && <EmptyRow colSpan={3}>Nunca se le asignó un conductor.</EmptyRow>}
            {assignments.data?.map((assignment) => (
              <tr key={assignment.id}>
                <Td>
                  <Link to={`/conductores/${assignment.driver_id}`} className="text-teal-700 hover:underline">
                    {assignment.driver_name}
                  </Link>
                </Td>
                <Td>{formatDate(assignment.starts_on)}</Td>
                <Td>{assignment.ends_on ? formatDate(assignment.ends_on) : 'Vigente'}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  )
}

function AssignForm({ vehicle }: { vehicle: Vehicle }) {
  const queryClient = useQueryClient()
  const [driverId, setDriverId] = useState('')
  const [startsOn, setStartsOn] = useState(todayInEcuador())

  const drivers = useQuery({ queryKey: ['drivers', 'list'], queryFn: () => api<Driver[]>('/drivers') })
  // Un camión pesado solo lo maneja alguien con licencia tipo E.
  const eligible = drivers.data?.filter((d) => vehicle.type !== 'heavy_truck' || d.license_type === 'E')

  const save = useMutation({
    mutationFn: () =>
      api('/assignments', {
        method: 'POST',
        body: { driver_id: Number(driverId), vehicle_id: vehicle.id, starts_on: startsOn },
      }),
    onSuccess: () => {
      setDriverId('')
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      queryClient.invalidateQueries({ queryKey: ['drivers'] })
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Asignar conductor</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={save.error} />
        <div className="grid grid-cols-3 items-end gap-4">
          <Field label="Conductor">
            <Select required value={driverId} onChange={(e) => setDriverId(e.target.value)}>
              <option value="">Elegir…</option>
              {eligible?.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.last_name}, {driver.first_name} · Tipo {driver.license_type} · {driver.base}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Desde">
            <Input type="date" required value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </Field>
          <Button type="submit" disabled={save.isPending}>
            Asignar
          </Button>
        </div>
      </form>
    </Card>
  )
}
