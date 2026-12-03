// Los componentes de Rumbo para lo que solo esta app tiene: placas, estados de vehículo
// y de servicio, desgaste, la tarjeta de la flota e incidentes. Van sobre Kumo; sus
// estilos están en rumbo.css. Portados del sistema de diseño «Rumbo».
import { Tooltip, cn } from '@cloudflare/kumo'
import type { IconWeight } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { FleetState, IncidentKind, IncidentSeverity, MaintenanceStatus, ServiceView, VehicleType } from '../api/types'
import { INCIDENT_KIND, isRoad, SERVICE, serviceDetail, SEVERITY, STATE, TYPE_ICON, wearRatio } from '../lib/fleet'
import { VOCABULARY, type IconName } from './icons'

export function Icon({
  name,
  size = 16,
  weight,
  className,
  title,
}: {
  name: IconName
  size?: number
  weight?: IconWeight
  className?: string
  title?: string
}) {
  const [Component, defaultWeight, label] = VOCABULARY[name]
  return (
    <Component
      size={size}
      weight={weight ?? defaultWeight}
      className={cn('rb-icon', className)}
      aria-label={title ?? label}
      role="img"
    />
  )
}

/** El estado de un vehículo: ícono y palabra; compacto, solo el ícono con su palabra en un tooltip. */
export function VehicleState({
  state,
  compact = false,
  size = 'sm',
  className,
}: {
  state: FleetState
  compact?: boolean
  size?: 'sm' | 'md'
  className?: string
}) {
  const { name, label } = STATE[state]
  const chip = (
    <span
      className={cn('rb-chip', `rb-state-${name}`, compact && 'rb-chip-compact', size === 'md' && 'rb-chip-md', className)}
      aria-label={compact ? label : undefined}
    >
      <Icon name={name} size={size === 'md' ? 16 : 14} title={label} />
      {!compact && <span>{label}</span>}
    </span>
  )
  return compact ? <Tooltip content={label}>{chip}</Tooltip> : chip
}

/** El estado de un servicio con el dato que lo decidió: «Vencido 1.770 km tarde». */
export function ServiceStatus({
  status,
  detail,
  compact = false,
  className,
}: {
  status: MaintenanceStatus
  detail?: string
  compact?: boolean
  className?: string
}) {
  const { name, label } = SERVICE[status]
  const chip = (
    <span
      className={cn('rb-chip', `rb-service-${name}`, compact && 'rb-chip-compact', className)}
      aria-label={compact ? (detail ? `${label} · ${detail}` : label) : undefined}
    >
      <Icon name={name} size={14} title={label} />
      {!compact && <span>{label}</span>}
      {!compact && detail && <span className="rb-chip-detail">{detail}</span>}
    </span>
  )
  return compact ? <Tooltip content={detail ? `${label} · ${detail}` : label}>{chip}</Tooltip> : chip
}

/** Una placa, como placa. Con `href`, lleva a ese lugar. */
export function PlateChip({
  plate,
  type,
  size = 'md',
  href,
  className,
}: {
  plate: string
  type?: VehicleType
  size?: 'sm' | 'md' | 'lg'
  href?: string
  className?: string
}) {
  const inner = (
    <>
      {type && <Icon name={TYPE_ICON[type]} size={size === 'lg' ? 18 : 14} className="rb-plate-type" />}
      <span className="rb-plate">
        {size === 'lg' && <span className="rb-plate-country">ECUADOR</span>}
        <span className="rb-plate-number">{plate}</span>
      </span>
    </>
  )
  const cls = cn('rb-plate-chip', `rb-plate-${size}`, href && 'rb-plate-link', className)
  if (href)
    return (
      <Link to={href} className={cls}>
        {inner}
      </Link>
    )
  return <span className={cls}>{inner}</span>
}

/**
 * El desgaste de un servicio: la barra se llena con lo gastado del intervalo (por km o
 * por fecha, lo más avanzado) y toma el color de su estado.
 */
export function WearBar({
  service,
  icon = 'desgaste',
  compact = false,
  className,
}: {
  service: ServiceView
  icon?: IconName
  compact?: boolean
  className?: string
}) {
  const { name } = SERVICE[service.status]
  const ratio = wearRatio(service)
  return (
    <div className={cn('rb-wear', `rb-wear-${name}`, compact && 'rb-wear-compact', className)}>
      <div className="rb-wear-head">
        <span className="rb-wear-label">
          <Icon name={icon} size={14} />
          {service.kind_label}
        </span>
        <span className="rb-wear-summary">
          <Icon name={name} size={12} title={SERVICE[service.status].label} />
          {serviceDetail(service)}
        </span>
      </div>
      <div
        className="rb-wear-track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-label={service.kind_label}
      >
        <div className="rb-wear-fill" style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
      </div>
    </div>
  )
}

/** Un vehículo en la grilla de la flota: placa, modelo, sus dos estados y lo que hay que saber. */
export function FleetTile({
  plate,
  model,
  type,
  state,
  health,
  note,
  href,
}: {
  plate: string
  model: string
  type: VehicleType
  state: FleetState
  health: MaintenanceStatus
  note?: string
  href: string
}) {
  const vehicle = STATE[state]
  const service = SERVICE[health]
  const noteInk = state === 'operational' || state === 'on_route' ? service.name : vehicle.name
  return (
    <Link
      to={href}
      className={cn('rb-tile', `rb-tile-${vehicle.name}`)}
      aria-label={`${plate} · ${vehicle.label} · ${service.label}${note ? ` · ${note}` : ''}`}
    >
      <span className="rb-tile-top">
        <Icon name={TYPE_ICON[type]} size={20} className="rb-tile-type" />
        <span className="rb-tile-marks">
          <Icon name={service.name} size={14} className={`rb-ink-${service.name}`} title={service.label} />
          <Icon name={vehicle.name} size={14} className={`rb-ink-${vehicle.name}`} title={vehicle.label} />
        </span>
      </span>
      <span className="rb-tile-plate">{plate}</span>
      <span className="rb-tile-model">{model}</span>
      {note && <span className={cn('rb-tile-note', `rb-ink-${noteInk}`)}>{note}</span>}
    </Link>
  )
}

/** Un incidente: su tipo con ícono, lo que pasó y su gravedad. Mecánicos en rojo, de vía en gris. */
export function IncidentBadge({
  kind,
  label,
  severity,
  className,
}: {
  kind: IncidentKind | null
  label?: ReactNode
  severity?: IncidentSeverity | null
  className?: string
}) {
  const category = isRoad(kind) ? 'via' : 'mecanico'
  return (
    <span
      className={cn('rb-chip', `rb-incident-${category}`, severity && `rb-severity-${severity}`, className)}
    >
      <Icon name={kind ?? 'mechanical'} size={14} />
      <span>{label ?? (kind ? INCIDENT_KIND[kind] : 'Incidente')}</span>
      {severity && <span className="rb-chip-detail">{SEVERITY[severity]}</span>}
    </span>
  )
}
