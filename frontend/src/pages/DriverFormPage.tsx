import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import type { Base, Driver, LicenseType } from '../api/types'
import { useBreadcrumbs } from '../components/useBreadcrumbs'
import { PageHeader } from '../components/PageHeader'
import { Button, Card, Checkbox, ErrorMessage, Input, Loading, Select } from '../components/ui'
import { baseOptions } from '../lib/labels'

type FormValues = Pick<
  Driver,
  'first_name' | 'last_name' | 'cedula' | 'phone' | 'license_type' | 'license_expires_on' | 'base' | 'active'
>

const licenseOptions = [
  { value: 'C', label: 'Tipo C (carga liviana)' },
  { value: 'E', label: 'Tipo E (carga pesada)' },
]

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
    return driver.error ? <ErrorMessage error={driver.error} /> : <Loading />
  }
  return <DriverForm driver={driver.data} />
}

function DriverForm({ driver }: { driver?: Driver }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useBreadcrumbs(
    driver
      ? [{ label: driver.full_name, href: `/conductores/${driver.id}` }, { label: 'Editar' }]
      : [{ label: 'Nuevo conductor' }],
  )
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
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorMessage error={save.error} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nombres" required value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
            <Input label="Apellidos" required value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
            <Input
              label="Cédula"
              required
              inputMode="numeric"
              maxLength={10}
              value={form.cedula}
              onChange={(e) => set('cedula', e.target.value.replace(/\D/g, ''))}
            />
            <Input label="Teléfono" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            <Select
              label="Tipo de licencia"
              value={form.license_type}
              onChange={(value) => set('license_type', value as LicenseType)}
              options={licenseOptions}
            />
            <Input
              label="Vencimiento de la licencia"
              type="date"
              required
              value={form.license_expires_on}
              onChange={(e) => set('license_expires_on', e.target.value)}
            />
            <Select
              label="Sede"
              value={form.base}
              onChange={(value) => set('base', value as Base)}
              options={baseOptions}
            />
          </div>
          <Checkbox label="Activo" checked={form.active} onChange={(checked) => set('active', checked)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={save.isPending}>
              Guardar
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
