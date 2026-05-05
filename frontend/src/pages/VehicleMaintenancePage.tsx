import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import { useCanManageFleet } from '../auth/context'
import type { MaintenanceKind, MaintenancePlan, MaintenanceRecord, Vehicle } from '../api/types'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { formatDate, formatKm, formatMoney } from '../lib/format'

type Kind = { value: MaintenanceKind; label: string }

export function VehicleMaintenancePage() {
  const vehicleId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const queryClient = useQueryClient()
  const plansKey = ['maintenance', 'plans', vehicleId]
  const [recording, setRecording] = useState<MaintenancePlan | null>(null)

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
          canManage && (
            <Button variant="secondary" onClick={() => applyDefaults.mutate()} disabled={applyDefaults.isPending}>
              Aplicar planes por defecto
            </Button>
          )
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
                {formatDate(plan.last_done_on)} · {formatKm(plan.last_done_km)}
              </Td>
              <Td>
                <NextDue plan={plan} />
              </Td>
              <Td>{plan.status && <MaintenanceStatusBadge status={plan.status} />}</Td>
              <Td className="space-x-3 text-right">
                <button className="text-sm text-teal-700 hover:underline" onClick={() => setRecording(plan)}>
                  Registrar
                </button>
                {canManage && (
                  <button
                    className="text-sm text-red-600 hover:underline"
                    onClick={() => {
                      if (confirm(`¿Eliminar el plan "${plan.kind_label}"?`)) deletePlan.mutate(plan.id)
                    }}
                  >
                    Eliminar
                  </button>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {vehicle.data && recording && (
        <RecordForm key={recording.id} vehicle={vehicle.data} plan={recording} onDone={() => setRecording(null)} />
      )}
      <RecordHistory vehicleId={vehicleId} />
      {vehicle.data && canManage && <NewPlanForm vehicle={vehicle.data} />}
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

function RecordForm({ vehicle, plan, onDone }: { vehicle: Vehicle; plan: MaintenancePlan; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [performedOn, setPerformedOn] = useState('')
  const [odometerKm, setOdometerKm] = useState(String(vehicle.odometer_km))
  const [shop, setShop] = useState('')
  const [cost, setCost] = useState('')
  const [notes, setNotes] = useState('')

  const save = useMutation({
    mutationFn: () =>
      api('/maintenance/records', {
        method: 'POST',
        body: {
          plan_id: plan.id,
          performed_on: performedOn,
          odometer_km: odometerKm,
          shop,
          cost_usd: cost,
          notes,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      // El registro puede subir el kilometraje: refrescar también el listado de vehículos.
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      onDone()
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Card className="border-teal-200 p-6">
      <h2 className="mb-4 text-lg font-semibold">Registrar mantenimiento: {plan.kind_label}</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={save.error} />
        <div className="grid grid-cols-4 gap-4">
          <Field label="Fecha">
            <Input type="date" required value={performedOn} onChange={(e) => setPerformedOn(e.target.value)} />
          </Field>
          <Field label="Kilometraje">
            <Input type="number" min={0} required value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} />
          </Field>
          <Field label="Taller">
            <Input required value={shop} onChange={(e) => setShop(e.target.value)} />
          </Field>
          <Field label="Costo (USD)">
            <Input type="number" min={0} step="0.01" required value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
        </div>
        <Field label="Observaciones">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Registrar
          </Button>
        </div>
      </form>
    </Card>
  )
}

function RecordHistory({ vehicleId }: { vehicleId: number }) {
  const records = useQuery({
    queryKey: ['maintenance', 'records', vehicleId],
    queryFn: () => api<MaintenanceRecord[]>(`/maintenance/vehicles/${vehicleId}/records`),
  })

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Historial</h2>
      <ErrorMessage error={records.error} />
      <Table>
        <thead>
          <tr>
            <Th>Fecha</Th>
            <Th>Mantenimiento</Th>
            <Th className="text-right">Kilometraje</Th>
            <Th>Taller</Th>
            <Th className="text-right">Costo</Th>
            <Th>Observaciones</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {records.data?.length === 0 && <EmptyRow colSpan={6}>Sin mantenimientos registrados.</EmptyRow>}
          {records.data?.map((record) => (
            <tr key={record.id}>
              <Td>{formatDate(record.performed_on)}</Td>
              <Td>{record.kind_label}</Td>
              <Td className="text-right tabular-nums">{formatKm(record.odometer_km)}</Td>
              <Td>{record.shop}</Td>
              <Td className="text-right tabular-nums">{formatMoney(record.cost_usd)}</Td>
              <Td className="whitespace-normal text-slate-500">{record.notes}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
