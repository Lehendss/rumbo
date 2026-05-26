import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Page, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { VehicleStatusBadge } from '../components/VehicleStatusBadge'
import { ErrorMessage, Input, Select } from '../components/ui'
import { formatKm } from '../lib/format'
import { bases, vehicleStatusLabels, vehicleTypeLabels } from '../lib/labels'

const FILTERS = ['q', 'status', 'base', 'type'] as const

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
            <Link
              to="/vehiculos/nuevo"
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Nuevo vehículo
            </Link>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          className="max-w-xs"
          placeholder="Buscar por placa, marca o modelo"
          value={filters.q}
          onChange={(e) => setParam('q', e.target.value)}
        />
        <Select className="max-w-48" value={filters.status} onChange={(e) => setParam('status', e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(vehicleStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select className="max-w-40" value={filters.base} onChange={(e) => setParam('base', e.target.value)}>
          <option value="">Todas las sedes</option>
          {bases.map((base) => (
            <option key={base}>{base}</option>
          ))}
        </Select>
        <Select className="max-w-44" value={filters.type} onChange={(e) => setParam('type', e.target.value)}>
          <option value="">Todos los tipos</option>
          {Object.entries(vehicleTypeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      <ErrorMessage error={vehicles.error} />
      <Table>
        <thead>
          <tr>
            <Th>Placa</Th>
            <Th>Vehículo</Th>
            <Th>Año</Th>
            <Th>Tipo</Th>
            <Th>Sede</Th>
            <Th className="text-right">Kilometraje</Th>
            <Th>Estado</Th>
            <Th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {vehicles.isPending && <EmptyRow colSpan={8}>Cargando…</EmptyRow>}
          {vehicles.data?.items.length === 0 && <EmptyRow colSpan={8}>No hay vehículos que coincidan.</EmptyRow>}
          {vehicles.data?.items.map((vehicle) => (
            <tr key={vehicle.id} className="hover:bg-slate-50">
              <Td>
                {canManage ? (
                  <Link to={`/vehiculos/${vehicle.id}/editar`} className="font-mono font-medium text-teal-700 hover:underline">
                    {vehicle.plate}
                  </Link>
                ) : (
                  <span className="font-mono font-medium">{vehicle.plate}</span>
                )}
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
              <Td className="text-right">
                <Link to={`/vehiculos/${vehicle.id}/mantenimiento`} className="text-sm text-teal-700 hover:underline">
                  Mantenimiento
                </Link>
              </Td>
            </tr>
          ))}
        </tbody>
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
