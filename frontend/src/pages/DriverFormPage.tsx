import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import type { Base, Driver, LicenseType } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { bases } from '../lib/labels'

type FormValues = Pick<
  Driver,
  'first_name' | 'last_name' | 'cedula' | 'phone' | 'license_type' | 'license_expires_on' | 'base' | 'active'
>

const emptyForm: FormValues = {
  first_name: '',
  last_name: '',
  cedula: '',
  phone: '',
  license_type: 'C',
  license_expires_on: '',
  base: 'Cuenca',
  active: true,
}

export function DriverFormPage() {
  const { id } = useParams()
  const driver = useQuery({
    queryKey: ['drivers', Number(id)],
    queryFn: () => api<Driver>(`/drivers/${id}`),
    enabled: id !== undefined,
  })

  if (id !== undefined && !driver.data) {
    return driver.error ? <ErrorMessage error={driver.error} /> : <p className="text-slate-500">Cargando…</p>
  }
  return <DriverForm driver={driver.data} />
}

function DriverForm({ driver }: { driver?: Driver }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<FormValues>(() => {
    if (!driver) return emptyForm
    const { first_name, last_name, cedula, phone, license_type, license_expires_on, base, active } = driver
    return { first_name, last_name, cedula, phone, license_type, license_expires_on, base, active }
  })

  const save = useMutation({
    mutationFn: () =>
      driver
        ? api<Driver>(`/drivers/${driver.id}`, { method: 'PATCH', body: form })
        : api<Driver>('/drivers', { method: 'POST', body: form }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] })
      navigate(`/conductores/${saved.id}`)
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
      <PageHeader title={driver ? `Editar ${driver.full_name}` : 'Nuevo conductor'} />
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage error={save.error} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nombres">
              <Input required value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
            </Field>
            <Field label="Apellidos">
              <Input required value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
            </Field>
            <Field label="Cédula">
              <Input
                required
                inputMode="numeric"
                maxLength={10}
                value={form.cedula}
                onChange={(e) => set('cedula', e.target.value.replace(/\D/g, ''))}
              />
            </Field>
            <Field label="Teléfono">
              <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </Field>
            <Field label="Tipo de licencia">
              <Select value={form.license_type} onChange={(e) => set('license_type', e.target.value as LicenseType)}>
                <option value="C">Tipo C (carga liviana)</option>
                <option value="E">Tipo E (carga pesada)</option>
              </Select>
            </Field>
            <Field label="Vencimiento de la licencia">
              <Input
                type="date"
                required
                value={form.license_expires_on}
                onChange={(e) => set('license_expires_on', e.target.value)}
              />
            </Field>
            <Field label="Sede">
              <Select value={form.base} onChange={(e) => set('base', e.target.value as Base)}>
                {bases.map((base) => (
                  <option key={base}>{base}</option>
                ))}
              </Select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set('active', e.target.checked)}
              className="rounded border-slate-300"
            />
            Activo
          </label>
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
