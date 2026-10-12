import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { Dashboard } from '../api/types'
import { useAuth } from '../auth/context'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { Card, ErrorMessage } from '../components/ui'
import { greeting } from '../lib/format'

export function DashboardPage() {
  const { user } = useAuth()
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/dashboard'),
    refetchOnWindowFocus: true,
  })

  if (dashboard.error) return <ErrorMessage error={dashboard.error} />
  if (!dashboard.data) return <p className="text-slate-500">Cargando…</p>
  const { maintenance, vehicles_by_status: byStatus, vehicles_without_driver: withoutDriver } = dashboard.data

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting()}, ${user?.name.split(' ')[0]}`} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {byStatus && (
          <>
            <Stat label="Vehículos activos" value={byStatus.active ?? 0} />
            <Stat label="En taller" value={byStatus.in_shop ?? 0} tone="amber" />
            <Stat label="Fuera de servicio" value={byStatus.out_of_service ?? 0} tone="red" />
          </>
        )}
        <Stat label="Mantenimientos vencidos" value={maintenance.overdue} tone="red" to="/mantenimiento" />
        <Stat label="Por vencer" value={maintenance.due_soon} tone="amber" to="/mantenimiento" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Mantenimientos por atender</h2>
          {maintenance.items.length === 0 ? (
            <p className="text-slate-500">Toda la flota está al día.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {maintenance.items.map((plan) => (
                <li key={plan.id} className="flex items-center justify-between gap-4 py-2">
                  <div>
                    <Link
                      to={`/vehiculos/${plan.vehicle_id}/mantenimiento`}
                      className="font-mono font-medium text-teal-700 hover:underline"
                    >
                      {plan.plate}
                    </Link>
                    <span className="ml-2">{plan.kind_label}</span>
                    <div className="text-xs">
                      <NextDue plan={plan} />
                    </div>
                  </div>
                  {plan.status && <MaintenanceStatusBadge status={plan.status} />}
                </li>
              ))}
            </ul>
          )}
          <Link to="/mantenimiento" className="mt-4 inline-block text-sm text-teal-700 hover:underline">
            Ver todos los mantenimientos
          </Link>
        </Card>

        {withoutDriver && (
          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Vehículos sin conductor</h2>
            {withoutDriver.length === 0 ? (
              <p className="text-slate-500">Todos los vehículos tienen conductor.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {withoutDriver.map((vehicle) => (
                  <li key={vehicle.id} className="py-2">
                    <Link
                      to={`/vehiculos/${vehicle.id}/conductores`}
                      className="font-mono font-medium text-teal-700 hover:underline"
                    >
                      {vehicle.plate}
                    </Link>
                    <span className="ml-2 text-slate-500">
                      {vehicle.make} {vehicle.model} · {vehicle.base}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}

const statTones = {
  slate: 'text-slate-900',
  amber: 'text-amber-600',
  red: 'text-red-600',
}

function Stat({
  label,
  value,
  tone = 'slate',
  to,
}: {
  label: string
  value: number
  tone?: keyof typeof statTones
  to?: string
}) {
  const content: ReactNode = (
    <>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${value > 0 ? statTones[tone] : 'text-slate-900'}`}>
        {value}
      </p>
    </>
  )
  return (
    <Card className="p-4">
      {to ? (
        <Link to={to} className="block">
          {content}
        </Link>
      ) : (
        content
      )}
    </Card>
  )
}
