import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { FleetPlan, MaintenanceStatus, Page } from '../api/types'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { PAGE_SIZE, Pagination } from '../components/Pagination'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from '../components/Table'
import { ErrorMessage, Link, SearchInput, Select } from '../components/ui'
import { maintenanceStatusLabels, toOptions } from '../lib/labels'

const statusOptions = [{ value: '', label: 'Todos los estados' }, ...toOptions(maintenanceStatusLabels)]

export function MaintenancePage() {
  // Se puede llegar ya filtrado: «Ver los 20» de «Hoy» abre /mantenimiento?estado=overdue.
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [status, setStatus] = useState<MaintenanceStatus | ''>((searchParams.get('estado') as MaintenanceStatus) ?? '')
  const [page, setPage] = useState(1)

  const plans = useQuery({
    queryKey: ['maintenance', 'fleet', search, status, page],
    queryFn: () => api<Page<FleetPlan>>('/maintenance/plans', { params: { q: search, status, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  })

  return (
    <div>
      <PageHeader title="Mantenimiento de la flota" icon="mantenimiento" />
      <div className="mb-4 flex gap-3">
        <div className="w-80">
          <SearchInput
            aria-label="Buscar por placa"
            placeholder="Buscar por placa"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <Select
          aria-label="Estado"
          className="w-48"
          value={status}
          onChange={(value) => {
            setStatus(value as MaintenanceStatus | '')
            setPage(1)
          }}
          options={statusOptions}
        />
      </div>
      <ErrorMessage error={plans.error} />
      <Table>
        <TableHead>
          <Th>Placa</Th>
          <Th>Vehículo</Th>
          <Th>Mantenimiento</Th>
          <Th>Próximo</Th>
          <Th>Estado</Th>
        </TableHead>
        <TableBody>
          {plans.isPending && <LoadingRow colSpan={5} />}
          {plans.data?.items.length === 0 && <EmptyRow colSpan={5}>No hay mantenimientos que coincidan.</EmptyRow>}
          {plans.data?.items.map((plan) => (
            <Tr key={plan.id}>
              <Td>
                <Link href={`/vehiculos/${plan.vehicle_id}/mantenimiento`} className="font-medium">
                  {plan.plate}
                </Link>
              </Td>
              <Td>
                {plan.make} {plan.model}
              </Td>
              <Td>{plan.kind_label}</Td>
              <Td>
                <NextDue plan={plan} />
              </Td>
              <Td>{plan.status && <MaintenanceStatusBadge status={plan.status} />}</Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
      <Pagination data={plans.data} onChange={setPage} />
    </div>
  )
}
