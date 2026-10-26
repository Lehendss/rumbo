import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Page, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from '../components/Table'
import { VehicleStatusBadge } from '../components/VehicleStatusBadge'
import { ErrorMessage, Input, Link, LinkButton, Select } from '../components/ui'
import { formatKm } from '../lib/format'
import { baseOptions, toOptions, vehicleStatusLabels, vehicleTypeLabels } from '../lib/labels'

const FILTERS = ['q', 'status', 'base', 'type'] as const

const statusOptions = [{ value: '', label: 'Todos los estados' }, ...toOptions(vehicleStatusLabels)]
const baseFilterOptions = [{ value: '', label: 'Todas las sedes' }, ...baseOptions]
const typeOptions = [{ value: '', label: 'Todos los tipos' }, ...toOptions(vehicleTypeLabels)]

export function VehiclesPage() {
  const canManage = useCanManageFleet()
  // Los filtros viven en la URL: se pueden compartir y sobreviven a recargar la página.
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = Object.fromEntries(FILTERS.map((key) => [key, searchParams.get(key) ?? '']))
  const page = Number(searchParams.get('page') ?? 1)

  const vehicles = useQuery({
    queryKey: ['vehicles', 'list', filters, page],
    queryFn: () => api<Page<Vehicle>>('/vehicles', { params: { ...filters, page } }),
    placeholderData: keepPreviousData,
  })

  function setParam(key: string, value: string) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'page') next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  return (
    <div>
      <PageHeader
        title="Vehículos"
        actions={
          canManage && (
            <LinkButton href="/vehiculos/nuevo" variant="primary">
              Nuevo vehículo
            </LinkButton>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-80">
          <Input
            aria-label="Buscar vehículo"
            placeholder="Buscar por placa, marca o modelo"
            value={filters.q}
            onChange={(e) => setParam('q', e.target.value)}
          />
        </div>
        <Select
          aria-label="Estado"
          className="w-48"
          value={filters.status}
          onChange={(value) => setParam('status', value)}
          options={statusOptions}
        />
        <Select
          aria-label="Sede"
          className="w-40"
          value={filters.base}
          onChange={(value) => setParam('base', value)}
          options={baseFilterOptions}
        />
        <Select
          aria-label="Tipo"
          className="w-44"
          value={filters.type}
          onChange={(value) => setParam('type', value)}
          options={typeOptions}
        />
      </div>
      <ErrorMessage error={vehicles.error} />
      <Table>
        <TableHead>
          <Th>Placa</Th>
          <Th>Vehículo</Th>
          <Th>Año</Th>
          <Th>Tipo</Th>
          <Th>Sede</Th>
          <Th className="text-right">Kilometraje</Th>
          <Th>Estado</Th>
        </TableHead>
        <TableBody>
          {vehicles.isPending && <LoadingRow colSpan={7} />}
          {vehicles.data?.items.length === 0 && <EmptyRow colSpan={7}>No hay vehículos que coincidan.</EmptyRow>}
          {vehicles.data?.items.map((vehicle) => (
            <Tr key={vehicle.id}>
              <Td>
                <Link href={`/vehiculos/${vehicle.id}`} className="font-mono font-medium">
                  {vehicle.plate}
                </Link>
              </Td>
              <Td>
                {vehicle.make} {vehicle.model}
              </Td>
              <Td>{vehicle.year}</Td>
              <Td>{vehicleTypeLabels[vehicle.type]}</Td>
              <Td>{vehicle.base}</Td>
              <Td className="text-right tabular-nums">{formatKm(vehicle.odometer_km)}</Td>
              <Td>
                <VehicleStatusBadge status={vehicle.status} />
              </Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
      {vehicles.data && (
        <Pagination
          page={vehicles.data.page}
          pageSize={vehicles.data.page_size}
          total={vehicles.data.total}
          onChange={(p) => setParam('page', String(p))}
        />
      )}
    </div>
  )
}
