import { Tooltip } from '@cloudflare/kumo'
import { InfoIcon } from '@phosphor-icons/react'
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
import { formatKm, greeting } from '../lib/format'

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
        <Stat
          label="Mantenimientos vencidos"
          value={maintenance.overdue}
          tone="danger"
          to="/mantenimiento"
          hint="Pasaron su fecha o su kilometraje."
        />
        <Stat
          label="Por vencer"
          value={maintenance.due_soon}
          tone="warning"
          to="/mantenimiento"
          hint={`Vencen en los próximos ${maintenance.due_soon_days} días o ${formatKm(maintenance.due_soon_km)}.`}
        />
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
  hint,
}: {
  label: string
  value: number
  tone?: keyof typeof statTones
  to?: string
  hint?: string
}) {
  // La etiqueta va en una sola línea y el número abajo, para que los números de todas las tarjetas
  // queden alineados aunque una etiqueta sea larga.
  const content: ReactNode = (
    <>
      <p className={`truncate text-sm text-kumo-subtle ${hint ? 'pr-6' : ''}`} title={label}>
        {label}
      </p>
      <p className={`mt-auto pt-2 text-3xl font-semibold tabular-nums ${value > 0 ? statTones[tone] : statTones.neutral}`}>
        {value}
      </p>
    </>
  )
  return (
    <Card className="relative p-4">
      {to ? (
        <RouterLink to={to} className="flex h-full flex-col">
          {content}
        </RouterLink>
      ) : (
        <div className="flex h-full flex-col">{content}</div>
      )}
      {/* Fuera del enlace: un botón dentro de un enlace no es válido. */}
      {hint && (
        <Tooltip
          content={hint}
          render={
            <button
              type="button"
              aria-label={`Qué cuenta «${label}»`}
              className="absolute top-4 right-3 text-kumo-subtle hover:text-kumo-strong"
            />
          }
        >
          <InfoIcon size={16} />
        </Tooltip>
      )}
    </Card>
  )
}
