import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Driver } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Badge } from '../components/Badge'
import { LicenseBadge } from '../components/LicenseBadge'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { ErrorMessage, Input, Select } from '../components/ui'
import { formatDate } from '../lib/format'
import { bases } from '../lib/labels'

export function DriversPage() {
  const canManage = useCanManageFleet()
  const [q, setQ] = useState('')
  const [base, setBase] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)

  const drivers = useQuery({
    queryKey: ['drivers', 'list', q, base, includeInactive],
    queryFn: () => api<Driver[]>('/drivers', { params: { q, base, include_inactive: includeInactive } }),
  })

  return (
    <div>
      <PageHeader
        title="Conductores"
        actions={
          canManage && (
            <Link
              to="/conductores/nuevo"
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Nuevo conductor
            </Link>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          className="max-w-xs"
          placeholder="Buscar por nombre o cédula"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select className="max-w-40" value={base} onChange={(e) => setBase(e.target.value)}>
          <option value="">Todas las sedes</option>
          {bases.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="rounded border-slate-300"
          />
          Incluir inactivos
        </label>
      </div>
      <ErrorMessage error={drivers.error} />
      <Table>
        <thead>
          <tr>
            <Th>Nombre</Th>
            <Th>Cédula</Th>
            <Th>Teléfono</Th>
            <Th>Licencia</Th>
            <Th>Vence</Th>
            <Th>Sede</Th>
            <Th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {drivers.isPending && <EmptyRow colSpan={7}>Cargando…</EmptyRow>}
          {drivers.data?.length === 0 && <EmptyRow colSpan={7}>No hay conductores que coincidan.</EmptyRow>}
          {drivers.data?.map((driver) => (
            <tr key={driver.id} className="hover:bg-slate-50">
              <Td>
                <Link to={`/conductores/${driver.id}`} className="font-medium text-teal-700 hover:underline">
                  {driver.last_name}, {driver.first_name}
                </Link>
              </Td>
              <Td className="font-mono">{driver.cedula}</Td>
              <Td>{driver.phone}</Td>
              <Td>Tipo {driver.license_type}</Td>
              <Td>{formatDate(driver.license_expires_on)}</Td>
              <Td>{driver.base}</Td>
              <Td className="space-x-2 text-right">
                {!driver.active && <Badge>Inactivo</Badge>}
                <LicenseBadge driver={driver} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
