import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api/client'
import type { Driver } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Badge } from '../components/Badge'
import { LicenseBadge } from '../components/LicenseBadge'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from '../components/Table'
import { Checkbox, ErrorMessage, Input, Link, LinkButton, Select } from '../components/ui'
import { formatDate } from '../lib/format'
import { baseOptions } from '../lib/labels'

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
            <LinkButton href="/conductores/nuevo" variant="primary">
              Nuevo conductor
            </LinkButton>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-80">
          <Input
            aria-label="Buscar conductor"
            placeholder="Buscar por nombre o cédula"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select
          aria-label="Sede"
          className="w-40"
          value={base}
          onChange={setBase}
          options={[{ value: '', label: 'Todas las sedes' }, ...baseOptions]}
        />
        <Checkbox label="Incluir inactivos" checked={includeInactive} onChange={setIncludeInactive} />
      </div>
      <ErrorMessage error={drivers.error} />
      <Table>
        <TableHead>
          <Th>Nombre</Th>
          <Th>Cédula</Th>
          <Th>Teléfono</Th>
          <Th>Licencia</Th>
          <Th>Vence</Th>
          <Th>Sede</Th>
          <Th />
        </TableHead>
        <TableBody>
          {drivers.isPending && <LoadingRow colSpan={7} />}
          {drivers.data?.length === 0 && <EmptyRow colSpan={7}>No hay conductores que coincidan.</EmptyRow>}
          {drivers.data?.map((driver) => (
            <Tr key={driver.id}>
              <Td>
                <Link href={`/conductores/${driver.id}`} className="font-medium">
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
            </Tr>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
