import { cn } from '@cloudflare/kumo'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Trip, TripDetail, TripPage } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { Badge } from '../components/Badge'
import { Drawer } from '../components/Drawer'
import { PageTitle } from '../components/PageHeader'
import { PAGE_SIZE, Pagination } from '../components/Pagination'
import { RegisterTripDialog } from '../components/RegisterTripDialog'
import { Segmented } from '../components/Segmented'
import { EmptyRow, LoadingRow, SortableTh, Table, TableBody, TableHead, Td, Tr } from '../components/Table'
import { Button, ErrorMessage, Input, Link, Loading, SearchInput, Select } from '../components/ui'
import { formatDate, formatDateTime, formatKm, formatTime, formatWeight, inputToIso, nowForInput, todayInEcuador } from '../lib/format'
import { formatDuration } from '../lib/fleet'
import { bases } from '../lib/labels'
import { invalidateFleet } from '../lib/queries'
import { useUrlState } from '../lib/useUrlState'
import { Icon, IncidentBadge, PlateChip } from '../rumbo/components'

// Los días hacia atrás de cada período; «todo» no filtra.
const PERIODS = [
  { value: '30', label: 'Últimos 30 días', days: 30 },
  { value: '7', label: 'Últimos 7 días', days: 7 },
  { value: '180', label: 'Últimos 6 meses', days: 180 },
  { value: 'todo', label: 'Desde el inicio', days: null },
]

// La columna de la URL (`orden`) y la de la API.
const SORTS: Record<string, string> = {
  salida: 'departed_at',
  vehiculo: 'plate',
  conductor: 'driver',
  ruta: 'route',
  cliente: 'client',
  peso: 'weight_kg',
  llegada: 'arrived_at',
  km: 'distance_km',
}
const DEFAULT_SORT = '-salida'

function daysAgo(days: number): string {
  const today = new Date(`${todayInEcuador()}T00:00:00Z`)
  return new Date(today.getTime() - (days - 1) * 86_400_000).toISOString().slice(0, 10)
}

/** La llegada: la hora sola si llegó el mismo día que salió. */
function arrival(trip: Trip): string {
  if (!trip.arrived_at) return ''
  return formatDate(trip.arrived_at) === formatDate(trip.departed_at) ? formatTime(trip.arrived_at) : formatDateTime(trip.arrived_at)
}

export function TripsPage() {
  const canManage = useCanManageFleet()
  const [params, setParam] = useUrlState(['estado', 'sede', 'periodo', 'q', 'orden', 'id'] as const)
  const [page, setPage] = useState(1)
  const [registering, setRegistering] = useState(false)

  const period = PERIODS.find((p) => p.value === (params.periodo || '30')) ?? PERIODS[0]
  const sort = params.orden || DEFAULT_SORT
  const query = {
    status: params.estado,
    base: params.sede,
    q: params.q,
    from: period?.days ? daysAgo(period.days) : '',
    sort: SORTS[sort.replace(/^-/, '')] ?? 'departed_at',
    dir: sort.startsWith('-') ? 'desc' : 'asc',
    page,
    page_size: PAGE_SIZE,
  }
  const trips = useQuery({
    queryKey: ['trips', 'list', query],
    queryFn: () => api<TripPage>('/trips', { params: query }),
    placeholderData: keepPreviousData,
  })

  // Cambiar un filtro vuelve a la primera página.
  function filter(key: 'estado' | 'sede' | 'periodo' | 'q' | 'orden', value: string) {
    setParam(key, value)
    setPage(1)
  }

  const counts = trips.data?.counts
  const header = (column: string, label: string, className?: string) => (
    <SortableTh
      column={column}
      label={label}
      sort={params.orden}
      defaultSort={DEFAULT_SORT}
      onSort={(value) => filter('orden', value)}
      className={className}
    />
  )
  const selectedId = params.id ? Number(params.id) : null

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageTitle icon="viajes">Viajes</PageTitle>
        {canManage && (
          <Button variant="primary" icon={<Icon name="crear" />} onClick={() => setRegistering(true)}>
            Registrar salida
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="Estado"
          value={params.estado}
          onChange={(value) => filter('estado', value)}
          segments={[
            { value: '', label: <Count label="Todos" n={counts?.all} /> },
            { value: 'open', label: <Count label="En ruta" n={counts?.open} /> },
            { value: 'closed', label: <Count label="Cerrados" n={counts?.closed} /> },
          ]}
        />
        <Segmented
          label="Sede"
          value={params.sede}
          onChange={(value) => filter('sede', value)}
          segments={[{ value: '', label: 'Ambas sedes' }, ...bases.map((base) => ({ value: base, label: base }))]}
        />
        <Select
          aria-label="Período"
          className="w-44"
          value={params.periodo || '30'}
          onChange={(value) => filter('periodo', value === '30' ? '' : value)}
          options={PERIODS.map((p) => ({ value: p.value, label: p.label }))}
        />
        <div className="w-72">
          <SearchInput
            aria-label="Buscar viaje"
            placeholder="Placa, conductor, cliente o carga"
            value={params.q}
            onChange={(e) => filter('q', e.target.value)}
          />
        </div>
      </div>

      <ErrorMessage error={trips.error} />
      <Table>
        <TableHead>
          {header('salida', 'Salida')}
          {header('vehiculo', 'Vehículo')}
          {header('conductor', 'Conductor')}
          {header('ruta', 'Ruta')}
          {header('cliente', 'Cliente')}
          {header('peso', 'Peso', 'text-right')}
          {header('llegada', 'Llegada')}
          {header('km', 'Recorrido', 'text-right')}
        </TableHead>
        <TableBody>
          {trips.isPending && <LoadingRow colSpan={8} />}
          {trips.data?.items.length === 0 && <EmptyRow colSpan={8}>Ningún viaje coincide.</EmptyRow>}
          {trips.data?.items.map((trip) => (
            <Tr
              key={trip.id}
              onClick={() => setParam('id', String(trip.id))}
              className={cn('cursor-pointer hover:bg-kumo-tint', trip.id === selectedId && 'bg-kumo-info-tint')}
            >
              <Td>
                {/* El botón deja abrir el panel con el teclado; la fila entera también lo abre. */}
                <button type="button" className="text-left hover:underline" onClick={() => setParam('id', String(trip.id))}>
                  {formatDateTime(trip.departed_at)}
                </button>
              </Td>
              <Td>
                <PlateChip plate={trip.plate} size="sm" />
              </Td>
              <Td className="max-w-44 truncate">{trip.driver_name}</Td>
              <Td>
                {trip.origin} → {trip.destination}
              </Td>
              <Td className="max-w-44 truncate">{trip.client || <span className="text-kumo-subtle">—</span>}</Td>
              <Td className="text-right">{trip.weight_kg ? formatWeight(trip.weight_kg) : '—'}</Td>
              <Td>{trip.arrived_at ? arrival(trip) : <Badge tone="info">En ruta</Badge>}</Td>
              <Td className="text-right">{trip.distance_km === null ? '—' : formatKm(trip.distance_km)}</Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
      <Pagination data={trips.data} onChange={setPage} />

      <Drawer
        open={selectedId !== null}
        onClose={() => setParam('id', '')}
        title={<TripTitle id={selectedId} />}
      >
        {selectedId !== null && <TripPanel id={selectedId} canClose={canManage} />}
      </Drawer>
      <RegisterTripDialog
        open={registering}
        onOpenChange={setRegistering}
        onRegistered={(trip) => setParam('id', String(trip.id))}
      />
    </div>
  )
}

function Count({ label, n }: { label: string; n: number | undefined }) {
  return (
    <span className="inline-flex gap-1">
      {label}
      {n !== undefined && <span className="text-kumo-subtle">{n.toLocaleString('es-EC')}</span>}
    </span>
  )
}

function useTrip(id: number | null) {
  return useQuery({
    queryKey: ['trips', id],
    queryFn: () => api<TripDetail>(`/trips/${id}`),
    enabled: id !== null,
  })
}

function TripTitle({ id }: { id: number | null }) {
  const trip = useTrip(id)
  if (!trip.data) return 'Viaje'
  return `${trip.data.origin} → ${trip.data.destination}`
}

function TripPanel({ id, canClose }: { id: number; canClose: boolean }) {
  const trip = useTrip(id)
  if (trip.error) return <ErrorMessage error={trip.error} />
  if (!trip.data) return <Loading />
  const t = trip.data
  const minutes = t.arrived_at ? Math.round((new Date(t.arrived_at).getTime() - new Date(t.departed_at).getTime()) / 60_000) : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <PlateChip plate={t.plate} type={t.vehicle.type} size="sm" href={`/vehiculos/${t.vehicle_id}`} />
        <span className="text-kumo-subtle">
          {t.vehicle.make} {t.vehicle.model}
        </span>
        {t.arrived_at ? <Badge>Llegó</Badge> : <Badge tone="info">En ruta</Badge>}
      </div>

      <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2 text-sm">
        <Field label="Conductor">
          <Link href={`/conductores/${t.driver_id}`}>{t.driver_name}</Link>
        </Field>
        <Field label="Salida">
          {formatDateTime(t.departed_at)} · {formatKm(t.start_km)}
        </Field>
        {t.arrived_at && t.end_km !== null && (
          <Field label="Llegada">
            {formatDateTime(t.arrived_at)} · {formatKm(t.end_km)}
          </Field>
        )}
        {t.distance_km !== null && minutes !== null && (
          <Field label="Recorrido">
            {formatKm(t.distance_km)} en {formatDuration(minutes)}
          </Field>
        )}
        <Field label="Cliente">{t.client || '—'}</Field>
        <Field label="Carga">
          {t.cargo || '—'}
          {t.weight_kg > 0 && ` · ${formatWeight(t.weight_kg)}`}
        </Field>
      </dl>

      {t.incidents.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-kumo-subtle">Incidentes</h3>
          {t.incidents.map((incident) => (
            <a
              key={incident.id}
              href={`/incidentes?id=${incident.id}`}
              className="block rounded-lg bg-kumo-recessed p-3 hover:bg-kumo-tint"
            >
              <IncidentBadge kind={incident.incident_kind} severity={incident.severity} />
              <p className="mt-1 text-sm text-kumo-subtle">
                {incident.place} · {formatTime(incident.occurred_at)}
              </p>
            </a>
          ))}
        </div>
      )}

      {!t.arrived_at && canClose && <CloseTripForm trip={t} />}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-kumo-subtle">{label}</dt>
      <dd className="text-kumo-strong">{children}</dd>
    </>
  )
}

function CloseTripForm({ trip }: { trip: Trip }) {
  const queryClient = useQueryClient()
  const [arrivedAt, setArrivedAt] = useState(nowForInput())
  const [endKm, setEndKm] = useState('')

  const close = useMutation({
    mutationFn: () =>
      api<Trip>(`/trips/${trip.id}/close`, {
        method: 'POST',
        body: { arrived_at: inputToIso(arrivedAt), end_km: Number(endKm) },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['vehicles'] })
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      queryClient.invalidateQueries({ queryKey: ['live'] })
      invalidateFleet(queryClient)
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    close.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-kumo-line pt-4">
      <ErrorMessage error={close.error} />
      <Input
        label="Llegada"
        type="datetime-local"
        required
        value={arrivedAt}
        onChange={(e) => setArrivedAt(e.target.value)}
      />
      <Input
        label="Km de llegada"
        type="number"
        min={trip.start_km}
        required
        description={`Salió con ${formatKm(trip.start_km)}`}
        value={endKm}
        onChange={(e) => setEndKm(e.target.value)}
      />
      <Button type="submit" variant="primary" loading={close.isPending}>
        Cerrar viaje
      </Button>
    </form>
  )
}
