import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api/client'
import type { Mechanic, WorkOrder } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { PriorityBadge, WorkOrderStatusBadge } from '../components/WorkOrderBadges'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { formatDateTime, formatMoney } from '../lib/format'

export function WorkOrderDetailPage() {
  const orderId = Number(useParams().id)
  const canManage = useCanManageFleet()
  const queryClient = useQueryClient()

  const order = useQuery({
    queryKey: ['work-orders', orderId],
    queryFn: () => api<WorkOrder>(`/work-orders/${orderId}`),
  })

  const changeStatus = useMutation({
    mutationFn: (body: { to: string; odometer_km?: number }) =>
      api<WorkOrder>(`/work-orders/${orderId}/transition`, { method: 'POST', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-orders'] })
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  if (order.error) return <ErrorMessage error={order.error} />
  if (!order.data) return <p className="text-slate-500">Cargando…</p>
  const o = order.data
  const closed = o.status === 'completed' || o.status === 'cancelled'

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <span className="font-mono">{o.code}</span>
            <WorkOrderStatusBadge status={o.status} />
            <PriorityBadge priority={o.priority} />
          </span>
        }
        actions={
          <>
            {o.status === 'open' && (
              <Button onClick={() => changeStatus.mutate({ to: 'in_progress' })} disabled={changeStatus.isPending}>
                Empezar trabajo
              </Button>
            )}
            {canManage && !closed && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (confirm(`¿Cancelar la orden ${o.code}?`)) changeStatus.mutate({ to: 'cancelled' })
                }}
                disabled={changeStatus.isPending}
              >
                Cancelar orden
              </Button>
            )}
          </>
        }
      />
      <ErrorMessage error={changeStatus.error} />
      <Card className="p-6">
        <p className="mb-4 text-lg">{o.description}</p>
        <dl className="grid grid-cols-3 gap-x-8 gap-y-4 text-sm">
          <Item label="Vehículo">
            <Link to={`/vehiculos/${o.vehicle_id}`} className="font-mono text-teal-700 hover:underline">
              {o.plate}
            </Link>
          </Item>
          <Item label="Mecánico">{o.assignee_name ?? 'Sin asignar'}</Item>
          <Item label="Plan de mantenimiento">{o.plan_id ? 'Sí' : 'No (reparación)'}</Item>
          <Item label="Abierta">{formatDateTime(o.opened_at)}</Item>
          <Item label="Empezada">{formatDateTime(o.started_at)}</Item>
          <Item label={o.status === 'cancelled' ? 'Cancelada' : 'Completada'}>
            {formatDateTime(o.status === 'cancelled' ? o.cancelled_at : o.completed_at)}
          </Item>
          <Item label="Mano de obra">{formatMoney(o.labor_usd)}</Item>
          <Item label="Repuestos">{formatMoney(o.parts_usd)}</Item>
          <Item label="Total">
            <span className="font-semibold">{formatMoney(o.total_usd)}</span>
          </Item>
        </dl>
      </Card>
      {!closed && <CostsForm order={o} />}
      {canManage && !closed && <ReassignForm order={o} />}
      {o.status === 'in_progress' && (
        <CompleteForm order={o} onComplete={(odometerKm) => changeStatus.mutate({ to: 'completed', odometer_km: odometerKm })} />
      )}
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

function useUpdateOrder(orderId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<WorkOrder>(`/work-orders/${orderId}`, { method: 'PATCH', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['work-orders'] }),
  })
}

function CostsForm({ order }: { order: WorkOrder }) {
  const update = useUpdateOrder(order.id)
  const [labor, setLabor] = useState(order.labor_usd)
  const [parts, setParts] = useState(order.parts_usd)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    update.mutate({ labor_usd: labor, parts_usd: parts })
  }

  return (
    <Card className="p-6">
      <h2 className="mb-4 font-semibold">Costos</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={update.error} />
        <div className="grid grid-cols-3 items-end gap-4">
          <Field label="Mano de obra (USD)">
            <Input type="number" min={0} step="0.01" value={labor} onChange={(e) => setLabor(e.target.value)} />
          </Field>
          <Field label="Repuestos (USD)">
            <Input type="number" min={0} step="0.01" value={parts} onChange={(e) => setParts(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" disabled={update.isPending}>
            Guardar costos
          </Button>
        </div>
      </form>
    </Card>
  )
}

function ReassignForm({ order }: { order: WorkOrder }) {
  const update = useUpdateOrder(order.id)
  const mechanics = useQuery({
    queryKey: ['work-orders', 'mechanics'],
    queryFn: () => api<Mechanic[]>('/work-orders/mechanics'),
  })

  return (
    <Card className="flex items-end gap-4 p-6">
      <Field label="Asignar a">
        <Select
          className="w-64"
          value={order.assignee_id ?? ''}
          onChange={(e) => update.mutate({ assignee_id: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Sin asignar</option>
          {mechanics.data?.map((mechanic) => (
            <option key={mechanic.id} value={mechanic.id}>
              {mechanic.name}
            </option>
          ))}
        </Select>
      </Field>
      <ErrorMessage error={update.error} />
    </Card>
  )
}

function CompleteForm({ order, onComplete }: { order: WorkOrder; onComplete: (odometerKm?: number) => void }) {
  const [odometerKm, setOdometerKm] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onComplete(odometerKm ? Number(odometerKm) : undefined)
  }

  return (
    <Card className="border-teal-200 p-6">
      <h2 className="mb-1 font-semibold">Completar orden</h2>
      {order.plan_id && (
        <p className="mb-4 text-sm text-slate-500">
          Esta orden cumple un plan de mantenimiento: al completarla queda registrado en el historial del vehículo.
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex items-end gap-4">
        <Field label="Kilometraje del vehículo (opcional)">
          <Input type="number" min={0} className="w-64" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} />
        </Field>
        <Button type="submit">Completar</Button>
      </form>
    </Card>
  )
}
