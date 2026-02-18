import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import type { MaintenanceKind, MaintenancePlan, Vehicle } from '../api/types'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { formatKm } from '../lib/format'

type Kind = { value: MaintenanceKind; label: string }

export function VehicleMaintenancePage() {
  const vehicleId = Number(useParams().id)
  const queryClient = useQueryClient()
  const plansKey = ['maintenance', 'plans', vehicleId]

  const vehicle = useQuery({
    queryKey: ['vehicles', vehicleId],
    queryFn: () => api<Vehicle>(`/vehicles/${vehicleId}`),
  })
  const plans = useQuery({
    queryKey: plansKey,
    queryFn: () => api<MaintenancePlan[]>(`/maintenance/vehicles/${vehicleId}/plans`),
  })

  const applyDefaults = useMutation({
    mutationFn: () => api(`/maintenance/vehicles/${vehicleId}/plans/defaults`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: plansKey }),
  })
  const deletePlan = useMutation({
    mutationFn: (planId: number) => api(`/maintenance/plans/${planId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: plansKey }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <>
            Mantenimiento ·{' '}
            <Link to="/vehiculos" className="font-mono text-teal-700 hover:underline">
              {vehicle.data?.plate}
            </Link>
          </>
        }
        actions={
          <Button variant="secondary" onClick={() => applyDefaults.mutate()} disabled={applyDefaults.isPending}>
            Aplicar planes por defecto
          </Button>
        }
      />
      <ErrorMessage error={plans.error ?? applyDefaults.error ?? deletePlan.error} />
      <Table>
        <thead>
          <tr>
            <Th>Mantenimiento</Th>
            <Th>Cada</Th>
            <Th>Último</Th>
            <Th>Próximo</Th>
            <Th>Estado</Th>
            <Th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {plans.data?.length === 0 && <EmptyRow colSpan={6}>Este vehículo no tiene planes.</EmptyRow>}
          {plans.data?.map((plan) => (
            <tr key={plan.id}>
              <Td className="font-medium">{plan.kind_label}</Td>
              <Td>{describeInterval(plan)}</Td>
              <Td>
                {plan.last_done_on} · {formatKm(plan.last_done_km)}
              </Td>
              <Td>
                <NextDue plan={plan} />
              </Td>
              <Td>{plan.status && <MaintenanceStatusBadge status={plan.status} />}</Td>
              <Td className="text-right">
                <button
                  className="text-sm text-red-600 hover:underline"
                  onClick={() => {
                    if (confirm(`¿Eliminar el plan "${plan.kind_label}"?`)) deletePlan.mutate(plan.id)
                  }}
                >
                  Eliminar
                </button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {vehicle.data && <NewPlanForm vehicle={vehicle.data} />}
    </div>
  )
}

function describeInterval(plan: MaintenancePlan): string {
  const parts = []
  if (plan.interval_km) parts.push(formatKm(plan.interval_km))
  if (plan.interval_months) parts.push(`${plan.interval_months} ${plan.interval_months === 1 ? 'mes' : 'meses'}`)
  return parts.join(' o ')
}

function NewPlanForm({ vehicle }: { vehicle: Vehicle }) {
  const queryClient = useQueryClient()
  const kinds = useQuery({ queryKey: ['maintenance', 'kinds'], queryFn: () => api<Kind[]>('/maintenance/kinds') })
  const [kind, setKind] = useState<MaintenanceKind>('oil')
  const [intervalKm, setIntervalKm] = useState('')
  const [intervalMonths, setIntervalMonths] = useState('')
  const [lastDoneOn, setLastDoneOn] = useState('')
  const [lastDoneKm, setLastDoneKm] = useState('')

  const create = useMutation({
    mutationFn: () =>
      api(`/maintenance/vehicles/${vehicle.id}/plans`, {
        method: 'POST',
        body: {
          kind,
          interval_km: intervalKm,
          interval_months: intervalMonths,
          last_done_on: lastDoneOn,
          last_done_km: lastDoneKm,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance', 'plans', vehicle.id] })
      setIntervalKm('')
      setIntervalMonths('')
      setLastDoneOn('')
      setLastDoneKm('')
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Agregar plan</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={create.error} />
        <div className="grid grid-cols-5 gap-4">
          <Field label="Mantenimiento">
            <Select value={kind} onChange={(e) => setKind(e.target.value as MaintenanceKind)}>
              {kinds.data?.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cada (km)">
            <Input type="number" min={1} value={intervalKm} onChange={(e) => setIntervalKm(e.target.value)} />
          </Field>
          <Field label="Cada (meses)">
            <Input type="number" min={1} value={intervalMonths} onChange={(e) => setIntervalMonths(e.target.value)} />
          </Field>
          <Field label="Última vez">
            <Input type="date" value={lastDoneOn} onChange={(e) => setLastDoneOn(e.target.value)} />
          </Field>
          <Field label="Km de la última vez">
            <Input
              type="number"
              min={0}
              placeholder={String(vehicle.odometer_km)}
              value={lastDoneKm}
              onChange={(e) => setLastDoneKm(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>
            Agregar
          </Button>
        </div>
      </form>
    </Card>
  )
}
