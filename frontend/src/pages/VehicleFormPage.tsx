import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import type { Base, Vehicle, VehicleStatus, VehicleType } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { bases, vehicleStatusLabels, vehicleTypeLabels } from '../lib/labels'

type FormValues = {
  plate: string
  make: string
  model: string
  year: string
  type: VehicleType
  base: Base
  odometer_km: string
  status: VehicleStatus
}

const emptyForm: FormValues = {
  plate: '',
  make: '',
  model: '',
  year: String(new Date().getFullYear()),
  type: 'light_truck',
  base: 'Cuenca',
  odometer_km: '0',
  status: 'active',
}

export function VehicleFormPage() {
  const { id } = useParams()
  const vehicle = useQuery({
    queryKey: ['vehicles', Number(id)],
    queryFn: () => api<Vehicle>(`/vehicles/${id}`),
    enabled: id !== undefined,
  })

  if (id !== undefined && !vehicle.data) {
    return vehicle.error ? <ErrorMessage error={vehicle.error} /> : <p className="text-slate-500">Cargando…</p>
  }
  return <VehicleForm vehicle={vehicle.data} />
}

function VehicleForm({ vehicle }: { vehicle?: Vehicle }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const editing = vehicle !== undefined
  const [applyDefaultPlans, setApplyDefaultPlans] = useState(true)
  const [form, setForm] = useState<FormValues>(
    vehicle ? toFormValues(vehicle) : emptyForm,
  )

  const save = useMutation({
    mutationFn: async () => {
      const body = { ...form, year: Number(form.year), odometer_km: Number(form.odometer_km) }
      if (editing) {
        // La placa no cambia y el kilometraje se actualiza con lecturas del odómetro.
        const { plate: _plate, odometer_km: _odometer, ...changes } = body
        return api<Vehicle>(`/vehicles/${vehicle.id}`, { method: 'PATCH', body: changes })
      }
      const created = await api<Vehicle>('/vehicles', { method: 'POST', body })
      if (applyDefaultPlans) {
        await api(`/maintenance/vehicles/${created.id}/plans/defaults`, { method: 'POST' })
      }
      return created
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      navigate(`/vehiculos/${saved.id}`)
    },
  })

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title={editing ? `Editar ${vehicle.plate}` : 'Nuevo vehículo'} />
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage error={save.error} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Placa">
              <Input
                required
                disabled={editing}
                placeholder="ABC-1234"
                value={form.plate}
                onChange={(e) => set('plate', e.target.value.toUpperCase())}
              />
            </Field>
            <Field label="Año">
              <Input type="number" required value={form.year} onChange={(e) => set('year', e.target.value)} />
            </Field>
            <Field label="Marca">
              <Input required value={form.make} onChange={(e) => set('make', e.target.value)} />
            </Field>
            <Field label="Modelo">
              <Input required value={form.model} onChange={(e) => set('model', e.target.value)} />
            </Field>
            <Field label="Tipo">
              <Select value={form.type} onChange={(e) => set('type', e.target.value as VehicleType)}>
                {Object.entries(vehicleTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sede">
              <Select value={form.base} onChange={(e) => set('base', e.target.value as Base)}>
                {bases.map((base) => (
                  <option key={base}>{base}</option>
                ))}
              </Select>
            </Field>
            {!editing && (
              <Field label="Kilometraje inicial">
                <Input
                  type="number"
                  min={0}
                  required
                  value={form.odometer_km}
                  onChange={(e) => set('odometer_km', e.target.value)}
                />
              </Field>
            )}
            <Field label="Estado">
              <Select value={form.status} onChange={(e) => set('status', e.target.value as VehicleStatus)}>
                {Object.entries(vehicleStatusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {!editing && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={applyDefaultPlans}
                onChange={(e) => setApplyDefaultPlans(e.target.checked)}
                className="rounded border-slate-300"
              />
              Aplicar los planes de mantenimiento por defecto de este tipo de vehículo
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function toFormValues(vehicle: Vehicle): FormValues {
  // Solo los campos del formulario: la API rechaza los que sobran (id, created_at…).
  const { plate, make, model, year, type, base, odometer_km, status } = vehicle
  return {
    plate,
    make,
    model,
    year: String(year),
    type,
    base,
    odometer_km: String(odometer_km),
    status,
  }
}
