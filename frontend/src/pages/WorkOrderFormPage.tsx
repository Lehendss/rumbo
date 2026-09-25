import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { MaintenancePlan, Mechanic, Page, Priority, Vehicle, WorkOrder } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { priorityLabels } from '../lib/labels'

export function WorkOrderFormPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [vehicleId, setVehicleId] = useState(searchParams.get('vehiculo') ?? '')
  const [planId, setPlanId] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [assigneeId, setAssigneeId] = useState('')

  const vehicles = useQuery({
    queryKey: ['vehicles', 'list', 'all'],
    queryFn: () => api<Page<Vehicle>>('/vehicles', { params: { page_size: 100 } }),
  })
  const plans = useQuery({
    queryKey: ['maintenance', 'plans', Number(vehicleId)],
    queryFn: () => api<MaintenancePlan[]>(`/maintenance/vehicles/${vehicleId}/plans`),
    enabled: vehicleId !== '',
  })
  const mechanics = useQuery({
    queryKey: ['work-orders', 'mechanics'],
    queryFn: () => api<Mechanic[]>('/work-orders/mechanics'),
  })

  const save = useMutation({
    mutationFn: () =>
      api<WorkOrder>('/work-orders', {
        method: 'POST',
        body: {
          vehicle_id: Number(vehicleId),
          plan_id: planId ? Number(planId) : null,
          description,
          priority,
          assignee_id: assigneeId ? Number(assigneeId) : null,
        },
      }),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['work-orders'] })
      navigate(`/ordenes/${order.id}`)
    },
  })

  function choosePlan(id: string) {
    setPlanId(id)
    const plan = plans.data?.find((p) => String(p.id) === id)
    if (plan && !description) setDescription(plan.kind_label)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Nueva orden de trabajo" />
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage error={save.error} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Vehículo">
              <Select
                required
                value={vehicleId}
                onChange={(e) => {
                  setVehicleId(e.target.value)
                  setPlanId('')
                }}
              >
                <option value="">Elegir…</option>
                {vehicles.data?.items.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.plate} · {vehicle.make} {vehicle.model}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Plan de mantenimiento (opcional)">
              <Select value={planId} disabled={!vehicleId} onChange={(e) => choosePlan(e.target.value)}>
                <option value="">Ninguno: reparación</option>
                {plans.data?.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.kind_label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Descripción">
            <Input required value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Prioridad">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Mecánico">
              <Select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Sin asignar</option>
                {mechanics.data?.map((mechanic) => (
                  <option key={mechanic.id} value={mechanic.id}>
                    {mechanic.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              Abrir orden
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
