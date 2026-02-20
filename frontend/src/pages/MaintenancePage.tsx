import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { FleetPlan, MaintenanceStatus } from '../api/types'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { EmptyRow, Table, Td, Th } from '../components/Table'
import { ErrorMessage, Input, Select } from '../components/ui'
import { maintenanceStatusLabels } from '../lib/labels'

export function MaintenancePage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<MaintenanceStatus | ''>('')

  const plans = useQuery({
    queryKey: ['maintenance', 'fleet', search, status],
    queryFn: () => api<FleetPlan[]>('/maintenance/plans', { params: { q: search, status } }),
  })

  return (
    <div>
      <PageHeader title="Mantenimiento de la flota" />
      <div className="mb-4 flex gap-3">
        <Input
          className="max-w-xs"
          placeholder="Buscar por placa"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select className="max-w-48" value={status} onChange={(e) => setStatus(e.target.value as MaintenanceStatus | '')}>
          <option value="">Todos los estados</option>
          {Object.entries(maintenanceStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      <ErrorMessage error={plans.error} />
      <Table>
        <thead>
          <tr>
            <Th>Placa</Th>
            <Th>Vehículo</Th>
            <Th>Mantenimiento</Th>
            <Th>Próximo</Th>
            <Th>Estado</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {plans.isPending && <EmptyRow colSpan={5}>Cargando…</EmptyRow>}
          {plans.data?.length === 0 && <EmptyRow colSpan={5}>No hay mantenimientos que coincidan.</EmptyRow>}
          {plans.data?.map((plan) => (
            <tr key={plan.id} className="hover:bg-slate-50">
              <Td>
                <Link
                  to={`/vehiculos/${plan.vehicle_id}/mantenimiento`}
                  className="font-mono font-medium text-teal-700 hover:underline"
                >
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
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
