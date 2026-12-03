import { Text, cn } from '@cloudflare/kumo'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { api } from '../api/client'
import type { Dashboard, FleetState } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Card, ErrorMessage, Link, LinkButton, Loading, Muted } from '../components/ui'
import { incidentLabel, SERVICE, serviceDetail, SEVERITY, STATE } from '../lib/fleet'
import { formatDate, formatDays, formatTime } from '../lib/format'
import { useNow } from '../lib/useLive'
import { Icon, IncidentBadge, PlateChip, ServiceStatus, VehicleState } from '../rumbo/components'
import type { IconName } from '../rumbo/icons'

const STATES: Exclude<FleetState, 'retired'>[] = ['stopped', 'in_shop', 'on_route', 'operational']
// El color de cada tramo de la barra de la flota.
const STRIP: Record<(typeof STATES)[number], string> = {
  stopped: 'bg-kumo-danger',
  in_shop: 'bg-kumo-warning',
  on_route: 'bg-kumo-info',
  operational: 'bg-kumo-success',
}

const longDate = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const monthName = new Intl.DateTimeFormat('es-EC', { month: 'long', timeZone: 'UTC' })
const wholeDollars = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function DashboardPage() {
  const canManage = useCanManageFleet()
  const now = useNow(60_000)
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/dashboard'),
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  })

  if (dashboard.error) return <ErrorMessage error={dashboard.error} />
  if (!dashboard.data) return <Loading />
  const data = dashboard.data

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-kumo-subtle">{capitalize(longDate.format(now))}</p>
        <Text variant="heading" size="lg" as="h1">
          <span className="text-2xl">Hoy</span>
        </Text>
      </div>

      {data.fleet && <FleetStrip fleet={data.fleet} />}
      {data.fleet && data.overdue && data.orders && data.spend && <Figures data={data} />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {data.to_decide && data.orders && <ToDecide data={data} />}
          <MostOverdue data={data} canManage={canManage} />
        </div>
        <div className="space-y-6">
          <InShop data={data} />
          {data.on_route && <OnRoute data={data} />}
        </div>
      </div>
    </div>
  )
}

function FleetStrip({ fleet }: { fleet: NonNullable<Dashboard['fleet']> }) {
  return (
    <section aria-label="Estado de la flota">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-kumo-fill">
        {STATES.map((state) =>
          fleet.by_state[state] > 0 ? (
            <div key={state} className={STRIP[state]} style={{ flexGrow: fleet.by_state[state] }} />
          ) : null,
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {STATES.map((state) => (
          <span key={state} className="flex items-center gap-1.5">
            <VehicleState state={state} />
            <span className="font-medium text-kumo-strong">{fleet.by_state[state]}</span>
          </span>
        ))}
        <Muted>de {fleet.total} vehículos</Muted>
        <Link href="/vehiculos" className="ml-auto">
          Ver la flota
        </Link>
      </div>
    </section>
  )
}

function Figure({
  icon,
  label,
  value,
  unit,
  note,
}: {
  icon: IconName
  label: string
  value: ReactNode
  unit?: ReactNode
  note?: ReactNode
}) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm text-kumo-subtle">
        <Icon name={icon} size={14} />
        {label}
      </p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="rb-figure">{value}</span>
        {unit && <span className="text-sm text-kumo-subtle">{unit}</span>}
      </p>
      {note && <p className="mt-1 text-xs text-kumo-subtle">{note}</p>}
    </Card>
  )
}

function Figures({ data }: { data: Dashboard }) {
  const fleet = data.fleet!
  const overdue = data.overdue!
  const orders = data.orders!
  const spend = data.spend!
  const usd = Number(spend.usd)
  const previous = Number(spend.previous_usd)
  const change = previous > 0 ? Math.round((usd / previous - 1) * 100) : null
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Figure
        icon="operativo"
        label="Disponibles"
        value={fleet.available}
        unit={`de ${fleet.total}`}
        note={`${fleet.by_state.on_route} en ruta ahora`}
      />
      <Figure
        icon="vencido"
        label="Servicios vencidos"
        value={overdue.plans}
        unit={`en ${overdue.vehicles} ${overdue.vehicles === 1 ? 'vehículo' : 'vehículos'}`}
        note={overdue.top_kinds.map((k) => `${k.label} ${k.count}`).join(' · ') || undefined}
      />
      <Figure
        icon="orden-de-trabajo"
        label="Órdenes abiertas"
        value={orders.open}
        unit={orders.average_days !== null ? `${orders.average_days.toLocaleString('es-EC')} días en promedio` : undefined}
        note={orders.unassigned.length > 0 ? `${orders.unassigned.length} sin mecánico` : undefined}
      />
      <Figure
        icon="costo"
        label={`Gasto de ${monthName.format(new Date(`${spend.month}-15`))}`}
        value={wholeDollars.format(usd)}
        unit={change !== null ? `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}%` : undefined}
        note={`frente a ${monthName.format(new Date(`${spend.previous_month}-15`))} (${wholeDollars.format(previous)})`}
      />
    </div>
  )
}

/** Una tarjeta con su título y, a la derecha, una cifra o un enlace. */
function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card title={title} actions={aside}>
      {children}
    </Card>
  )
}

function ToDecide({ data }: { data: Dashboard }) {
  const { incidents, licenses } = data.to_decide!
  const unassigned = data.orders!.unassigned
  const count = incidents.length + licenses.length + (unassigned.length > 0 ? 1 : 0)
  return (
    <Section title="Por decidir" aside={count > 0 ? <Muted>{count}</Muted> : undefined}>
      {count === 0 && <Muted>Nada por atender.</Muted>}
      <ul className="divide-y divide-kumo-hairline">
        {incidents.map((incident, i) => {
          // Un solo botón principal: el del incidente más grave, que va primero.
          const primary = i === 0
          const worst = incident.worst_service
          return (
            <Row
              key={`i${incident.id}`}
              lead={
                <>
                  <IncidentBadge
                    kind={incident.incident_kind}
                    label={incidentLabel(incident.incident_kind, incident.detail)}
                    className="max-w-full rounded-md whitespace-normal"
                  />
                  {incident.severity && (
                    <span
                      className={cn(
                        'mt-1 block text-xs',
                        incident.severity === 'can_continue' ? 'text-kumo-subtle' : 'font-medium text-kumo-danger',
                      )}
                    >
                      {SEVERITY[incident.severity]}
                    </span>
                  )}
                </>
              }
              action={
                <LinkButton href={`/incidentes?id=${incident.id}`} size="sm" variant={primary ? 'primary' : 'secondary'}>
                  Atender
                </LinkButton>
              }
            >
              <p className="flex flex-wrap items-center gap-2">
                <PlateChip plate={incident.vehicle.plate} type={incident.vehicle.type} size="sm" href={`/vehiculos/${incident.vehicle.id}`} />
                <span>
                  {incident.place} · {formatTime(incident.occurred_at)}
                </span>
              </p>
              {worst && worst.status !== 'ok' && (
                <p className="mt-1 text-sm text-kumo-subtle">
                  {worst.kind_label}: {SERVICE[worst.status].label.toLowerCase()}, {serviceDetail(worst)}
                </p>
              )}
            </Row>
          )
        })}
        {licenses.map((license) => (
          <Row
            key={`l${license.driver_id}`}
            lead={
              <ServiceStatus
                status={license.days_left < 0 ? 'overdue' : 'due_soon'}
                detail={license.days_left < 0 ? `hace ${formatDays(-license.days_left)}` : `en ${formatDays(license.days_left)}`}
              />
            }
            action={
              <LinkButton href={`/conductores/${license.driver_id}`} size="sm" icon={<Icon name="conductor" />}>
                Ver conductor
              </LinkButton>
            }
          >
            <p>
              Licencia de <strong className="text-kumo-strong">{license.name}</strong> (tipo {license.license_type}){' '}
              {license.days_left < 0 ? 'venció' : 'vence'} el {formatDate(license.expires_on).slice(0, 5)}
              {license.vehicle && (
                <>
                  {' · '}maneja{' '}
                  <PlateChip plate={license.vehicle.plate} size="sm" href={`/vehiculos/${license.vehicle.id}`} />
                </>
              )}
            </p>
          </Row>
        ))}
        {unassigned.length > 0 && (
          <Row lead={<Icon name="asignar" size={18} className="text-kumo-subtle" />}>
            <p>
              {unassigned.length} {unassigned.length === 1 ? 'orden sin mecánico' : 'órdenes sin mecánico'}:{' '}
              {unassigned.map((order, i) => (
                <span key={order.id}>
                  {i > 0 && ' · '}
                  <Link href={`/ordenes/${order.id}`}>{order.code}</Link>
                </span>
              ))}
            </p>
          </Row>
        )}
      </ul>
    </Section>
  )
}

function Row({ lead, action, children }: { lead: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="w-56 shrink-0 pt-0.5">{lead}</div>
      <div className="min-w-0 flex-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </li>
  )
}

function MostOverdue({ data, canManage }: { data: Dashboard; canManage: boolean }) {
  const { total, items } = data.most_overdue
  return (
    <Section
      title="Servicios más atrasados"
      aside={total > items.length ? <Link href="/mantenimiento?estado=overdue">Ver los {total}</Link> : undefined}
    >
      {items.length === 0 && <Muted>Ningún servicio vencido.</Muted>}
      <ul className="divide-y divide-kumo-hairline">
        {items.map(({ vehicle, service, work_order: order }) => (
          <li key={service.plan_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 first:pt-0 last:pb-0">
            <PlateChip plate={vehicle.plate} type={vehicle.type} size="sm" href={`/vehiculos/${vehicle.id}`} className="w-28" />
            <span className="min-w-40 flex-1">
              {service.kind_label}{' '}
              <span className="text-kumo-subtle">
                · {vehicle.make} {vehicle.model}
              </span>
            </span>
            <ServiceStatus status={service.status} detail={serviceDetail(service)} />
            <span className="w-32 text-right">
              {order ? (
                <Link href={`/ordenes/${order.id}`}>Ver {order.code}</Link>
              ) : (
                canManage && (
                  <LinkButton
                    href={`/ordenes/nueva?vehiculo=${vehicle.id}&plan=${service.plan_id}`}
                    size="sm"
                    variant="ghost"
                    icon={<Icon name="orden-de-trabajo" />}
                  >
                    Crear orden
                  </LinkButton>
                )
              )}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function InShop({ data }: { data: Dashboard }) {
  return (
    <Section title="En el taller">
      {data.in_shop.length === 0 && <Muted>Ningún vehículo en el taller.</Muted>}
      <ul className="divide-y divide-kumo-hairline">
        {data.in_shop.map(({ vehicle, work_order: order, days, overdue_services: others }) => (
          <li key={vehicle.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <PlateChip plate={vehicle.plate} type={vehicle.type} size="sm" href={`/vehiculos/${vehicle.id}`} />
              {days !== null && (
                <span className="flex items-center gap-1 text-sm text-kumo-subtle">
                  <Icon name="tiempo-detenido" size={14} />
                  {days === 0 ? 'Desde hoy' : formatDays(days)}
                </span>
              )}
            </div>
            <p className="mt-1">
              {order ? (
                <Link href={`/ordenes/${order.id}`}>
                  {order.code} · {order.description}
                </Link>
              ) : (
                <Muted>Sin orden de trabajo</Muted>
              )}
            </p>
            <p className="text-sm text-kumo-subtle">
              {[order?.assignee_name ?? (order ? 'Sin mecánico' : null), others.length ? `también tiene vencido: ${others.join(', ').toLowerCase()}` : null]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function OnRoute({ data }: { data: Dashboard }) {
  const trips = data.on_route ?? []
  return (
    <Section title="En ruta" aside={<Link href="/en-vivo">Ver en vivo</Link>}>
      {trips.length === 0 && <Muted>Ningún vehículo en ruta.</Muted>}
      <ul className="space-y-2">
        {trips.map(({ vehicle, trip, state }) => (
          <li key={vehicle.id} className={cn('flex items-center gap-3')}>
            <PlateChip plate={vehicle.plate} size="sm" href={`/vehiculos/${vehicle.id}`} />
            <span className="min-w-0 flex-1 truncate text-sm text-kumo-subtle">
              {trip.origin} → {trip.destination}
              {state === 'stopped' && ` · ${STATE.stopped.label.toLowerCase()}`}
            </span>
            <VehicleState state={state} compact />
          </li>
        ))}
      </ul>
    </Section>
  )
}
