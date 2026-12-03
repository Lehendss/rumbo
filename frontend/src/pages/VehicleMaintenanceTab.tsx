import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { useCanManageFleet } from '../auth/context'
import type { MaintenanceKind, MaintenancePlan, MaintenanceRecord, Vehicle } from '../api/types'
import { Pagination } from '../components/Pagination'
import { ConfirmDialog } from '../components/ConfirmButton'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { RowAction, RowActionSeparator, RowActions } from '../components/RowActions'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from '../components/Table'
import { Button, Card, ErrorMessage, Input, SectionTitle, Select } from '../components/ui'
import { formatDate, formatKm, formatMoney } from '../lib/format'
import { useVehicle } from './vehicleContext'

type Kind = { value: MaintenanceKind; label: string }

export function VehicleMaintenanceTab() {
  const vehicle = useVehicle()
  const vehicleId = vehicle.id
  const canManage = useCanManageFleet()
  const queryClient = useQueryClient()
  const plansKey = ['maintenance', 'plans', vehicleId]
  const [recording, setRecording] = useState<MaintenancePlan | null>(null)
  // El plan a eliminar se guarda aparte de `confirming` para que el título no se vacíe mientras el
  // diálogo se cierra.
  const [deleting, setDeleting] = useState<MaintenancePlan | null>(null)
  const [confirming, setConfirming] = useState(false)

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
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={() => applyDefaults.mutate()} loading={applyDefaults.isPending}>
            Aplicar planes por defecto
          </Button>
        </div>
      )}
      <ErrorMessage error={plans.error ?? applyDefaults.error ?? deletePlan.error} />
      <Table>
        <TableHead>
          <Th>Mantenimiento</Th>
          <Th>Cada</Th>
          <Th>Último</Th>
          <Th>Próximo</Th>
          <Th>Estado</Th>
          <Th>
            <span className="sr-only">Acciones</span>
          </Th>
        </TableHead>
        <TableBody>
          {plans.isPending && <LoadingRow colSpan={6} />}
          {plans.data?.length === 0 && <EmptyRow colSpan={6}>Este vehículo no tiene planes.</EmptyRow>}
          {plans.data?.map((plan) => (
            <Tr key={plan.id}>
              <Td className="font-medium">{plan.kind_label}</Td>
              <Td>{describeInterval(plan)}</Td>
              <Td>
                {formatDate(plan.last_done_on)} · {formatKm(plan.last_done_km)}
              </Td>
              <Td>
                <NextDue plan={plan} />
              </Td>
              <Td>{plan.status && <MaintenanceStatusBadge status={plan.status} />}</Td>
              <Td>
                <RowActions label={`Acciones de ${plan.kind_label}`}>
                  <RowAction onClick={() => setRecording(plan)}>Registrar mantenimiento</RowAction>
                  {canManage && (
                    <>
                      <RowActionSeparator />
                      <RowAction
                        danger
                        onClick={() => {
                          setDeleting(plan)
                          setConfirming(true)
                        }}
                      >
                        Eliminar plan
                      </RowAction>
                    </>
                  )}
                </RowActions>
              </Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
      {deleting && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`¿Eliminar el plan «${deleting.kind_label}»?`}
          description="Esta acción no se puede deshacer."
          confirmLabel="Eliminar plan"
          onConfirm={() => deletePlan.mutate(deleting.id)}
        />
      )}
      {recording && (
        <RecordForm key={recording.id} vehicle={vehicle} plan={recording} onDone={() => setRecording(null)} />
      )}
      <RecordHistory vehicleId={vehicleId} />
      {canManage && <NewPlanForm vehicle={vehicle} />}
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
    <Card title="Agregar plan">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={create.error} />
        <div className="grid grid-cols-5 gap-4">
          <Select
            label="Mantenimiento"
            value={kind}
            onChange={(value) => setKind(value as MaintenanceKind)}
            options={kinds.data ?? []}
          />
          <Input
            label="Cada (km)"
            type="number"
            min={1}
            value={intervalKm}
            onChange={(e) => setIntervalKm(e.target.value)}
          />
          <Input
            label="Cada (meses)"
            type="number"
            min={1}
            value={intervalMonths}
            onChange={(e) => setIntervalMonths(e.target.value)}
          />
          <Input label="Última vez" type="date" value={lastDoneOn} onChange={(e) => setLastDoneOn(e.target.value)} />
          <Input
            label="Km de la última vez"
            type="number"
            min={0}
            placeholder={String(vehicle.odometer_km)}
            value={lastDoneKm}
            onChange={(e) => setLastDoneKm(e.target.value)}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={create.isPending}>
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
    <Card title={`Registrar mantenimiento: ${plan.kind_label}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={save.error} />
        <div className="grid grid-cols-4 gap-4">
          <Input label="Fecha" type="date" required value={performedOn} onChange={(e) => setPerformedOn(e.target.value)} />
          <Input
            label="Kilometraje"
            type="number"
            min={0}
            required
            value={odometerKm}
            onChange={(e) => setOdometerKm(e.target.value)}
          />
          <Input label="Taller" required value={shop} onChange={(e) => setShop(e.target.value)} />
          <Input
            label="Costo (USD)"
            type="number"
            min={0}
            step="0.01"
            required
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </div>
        <Input label="Observaciones" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending}>
            Registrar
          </Button>
        </div>
      </form>
    </Card>
  )
}

// El historial se lee de cinco en cinco: lo reciente primero.
const HISTORY_PAGE = 5

function RecordHistory({ vehicleId }: { vehicleId: number }) {
  const [page, setPage] = useState(1)
  const records = useQuery({
    queryKey: ['maintenance', 'records', vehicleId],
    queryFn: () => api<MaintenanceRecord[]>(`/maintenance/vehicles/${vehicleId}/records`),
  })

  return (
    <div className="space-y-3">
      <SectionTitle>Historial</SectionTitle>
      <ErrorMessage error={records.error} />
      <Table>
        <TableHead>
          <Th>Fecha</Th>
          <Th>Mantenimiento</Th>
          <Th className="text-right">Kilometraje</Th>
          <Th>Taller</Th>
          <Th className="text-right">Costo</Th>
          <Th>Observaciones</Th>
        </TableHead>
        <TableBody>
          {records.isPending && <LoadingRow colSpan={6} />}
          {records.data?.length === 0 && <EmptyRow colSpan={6}>Sin mantenimientos registrados.</EmptyRow>}
          {records.data?.slice((page - 1) * HISTORY_PAGE, page * HISTORY_PAGE).map((record) => (
            <Tr key={record.id}>
              <Td>{formatDate(record.performed_on)}</Td>
              <Td>{record.kind_label}</Td>
              <Td className="text-right">{formatKm(record.odometer_km)}</Td>
              <Td>{record.shop}</Td>
              <Td className="text-right">{formatMoney(record.cost_usd)}</Td>
              <Td className="whitespace-normal text-kumo-subtle">{record.notes}</Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
      <Pagination
        data={records.data && { items: [], total: records.data.length, page, page_size: HISTORY_PAGE }}
        onChange={setPage}
      />
    </div>
  )
}
