import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { api } from '../api/client'
import type { Dashboard } from '../api/types'
import { useAuth } from '../auth/context'
import { MaintenanceStatusBadge } from '../components/MaintenanceStatusBadge'
import { NextDue } from '../components/NextDue'
import { PageHeader } from '../components/PageHeader'
import { Card, ErrorMessage, Link, Loading, Muted } from '../components/ui'
import { greeting } from '../lib/format'

export function DashboardPage() {
  const { user } = useAuth()
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/dashboard'),
    refetchOnWindowFocus: true,
  })

  if (dashboard.error) return <ErrorMessage error={dashboard.error} />
  if (!dashboard.data) return <Loading />
  const { maintenance, vehicles_by_status: byStatus, vehicles_without_driver: withoutDriver } = dashboard.data

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting()}, ${user?.name.split(' ')[0]}`} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {byStatus && (
          <>
            <Stat label="Vehículos activos" value={byStatus.active ?? 0} />
            <Stat label="En taller" value={byStatus.in_shop ?? 0} tone="warning" />
            <Stat label="Fuera de servicio" value={byStatus.out_of_service ?? 0} tone="danger" />
          </>
        )}
        <Stat label="Mantenimientos vencidos" value={maintenance.overdue} tone="danger" to="/mantenimiento" />
        <Stat label="Por vencer" value={maintenance.due_soon} tone="warning" to="/mantenimiento" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Mantenimientos por atender"
          actions={<Link href="/mantenimiento">Ver todos</Link>}
          className="lg:col-span-2"
        >
          {maintenance.items.length === 0 ? (
            <Muted>Toda la flota está al día.</Muted>
          ) : (
            <ul className="divide-y divide-kumo-hairline">
              {maintenance.items.map((plan) => (
                <li key={plan.id} className="flex items-center justify-between gap-4 py-2">
                  <div>
                    <Link href={`/vehiculos/${plan.vehicle_id}/mantenimiento`} className="font-mono font-medium">
                      {plan.plate}
                    </Link>
                    <span className="ml-2">{plan.kind_label}</span>
                    <div className="text-sm">
                      <NextDue plan={plan} />
                    </div>
                  </div>
                  {plan.status && <MaintenanceStatusBadge status={plan.status} />}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {withoutDriver && (
          <Card title="Vehículos sin conductor">
            {withoutDriver.length === 0 ? (
              <Muted>Todos los vehículos tienen conductor.</Muted>
            ) : (
              <ul className="divide-y divide-kumo-hairline">
                {withoutDriver.map((vehicle) => (
                  <li key={vehicle.id} className="py-2">
                    <Link href={`/vehiculos/${vehicle.id}/conductores`} className="font-mono font-medium">
                      {vehicle.plate}
                    </Link>
                    <span className="ml-2">
                      <Muted>
                        {vehicle.make} {vehicle.model} · {vehicle.base}
                      </Muted>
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
  neutral: 'text-kumo-strong',
  warning: 'text-kumo-warning',
  danger: 'text-kumo-danger',
}

function Stat({
  label,
  value,
  tone = 'neutral',
  to,
}: {
  label: string
  value: number
  tone?: keyof typeof statTones
  to?: string
}) {
  const content: ReactNode = (
    <>
      <p className="text-kumo-subtle">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${value > 0 ? statTones[tone] : statTones.neutral}`}>
        {value}
      </p>
    </>
  )
  return (
    <Card className="p-4">
      {to ? (
        <RouterLink to={to} className="block">
          {content}
        </RouterLink>
      ) : (
        content
      )}
    </Card>
  )
}
