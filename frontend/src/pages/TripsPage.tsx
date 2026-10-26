import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { Assignment, Page, Trip, Vehicle } from '../api/types'
import { useCanManageFleet } from '../auth/context'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { TripTable } from '../components/TripTable'
import { Button, Card, ErrorMessage, Input, Muted, SectionTitle, Select } from '../components/ui'
import { formatDateTime, formatKm, inputToIso, nowForInput } from '../lib/format'

export function TripsPage() {
  const canManage = useCanManageFleet()
  const [page, setPage] = useState(1)

  const openTrips = useQuery({
    queryKey: ['trips', 'open'],
    queryFn: () => api<Page<Trip>>('/trips', { params: { status: 'open', page_size: 100 } }),
  })
  const history = useQuery({
    queryKey: ['trips', 'closed', page],
    queryFn: () => api<Page<Trip>>('/trips', { params: { status: 'closed', page } }),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Viajes" />
      {canManage && <NewTripForm />}

      <div className="space-y-3">
        <SectionTitle>En ruta</SectionTitle>
        <ErrorMessage error={openTrips.error} />
        {openTrips.data?.items.length === 0 && <Muted>No hay vehículos en ruta.</Muted>}
        <div className="grid gap-4 lg:grid-cols-2">
          {openTrips.data?.items.map((trip) => <OpenTripCard key={trip.id} trip={trip} canClose={canManage} />)}
        </div>
      </div>

      <div className="space-y-3">
        <SectionTitle>Historial</SectionTitle>
        <ErrorMessage error={history.error} />
        <TripTable trips={history.data?.items} />
        {history.data && (
          <Pagination
            page={history.data.page}
            pageSize={history.data.page_size}
            total={history.data.total}
            onChange={setPage}
          />
        )}
      </div>
    </div>
  )
}

function NewTripForm() {
  const queryClient = useQueryClient()
  const [vehicleId, setVehicleId] = useState('')
  const [origin, setOrigin] = useState('Cuenca')
  const [destination, setDestination] = useState('Guayaquil')
  const [departedAt, setDepartedAt] = useState(nowForInput())

  const vehicles = useQuery({
    queryKey: ['vehicles', 'list', { status: 'active' }],
    queryFn: () => api<Page<Vehicle>>('/vehicles', { params: { status: 'active', page_size: 100 } }),
  })
  const cities = useQuery({ queryKey: ['trips', 'cities'], queryFn: () => api<string[]>('/trips/cities') })
  const cityOptions = cities.data?.map((city) => ({ value: city, label: city })) ?? []
  const assignments = useQuery({
    queryKey: ['vehicles', Number(vehicleId), 'assignments'],
    queryFn: () => api<Assignment[]>(`/vehicles/${vehicleId}/assignments`),
    enabled: vehicleId !== '',
  })
  // El conductor del viaje es el que tiene el vehículo asignado.
  const driver = assignments.data?.find((a) => a.ends_on === null)

  const save = useMutation({
    mutationFn: () =>
      api<Trip>('/trips', {
        method: 'POST',
        body: {
          vehicle_id: Number(vehicleId),
          driver_id: driver?.driver_id,
          origin,
          destination,
          departed_at: inputToIso(departedAt),
        },
      }),
    onSuccess: () => {
      setVehicleId('')
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })

  function chooseVehicle(id: string) {
    setVehicleId(id)
    const vehicle = vehicles.data?.items.find((v) => String(v.id) === id)
    if (vehicle) setOrigin(vehicle.base)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Card title="Registrar salida">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={save.error} />
        <div className="grid grid-cols-5 items-end gap-4">
          <Select
            label="Vehículo"
            required
            value={vehicleId}
            onChange={chooseVehicle}
            options={[
              { value: '', label: 'Elegir…' },
              ...(vehicles.data?.items.map((v) => ({ value: String(v.id), label: `${v.plate} · ${v.model}` })) ?? []),
            ]}
          />
          <Input
            label="Conductor"
            disabled
            value={vehicleId ? (driver?.driver_name ?? 'Sin conductor asignado') : ''}
          />
          <Select label="Origen" value={origin} onChange={setOrigin} options={cityOptions} />
          <Select label="Destino" value={destination} onChange={setDestination} options={cityOptions} />
          <Input
            label="Salida"
            type="datetime-local"
            required
            value={departedAt}
            onChange={(e) => setDepartedAt(e.target.value)}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!driver}>
            Registrar salida
          </Button>
        </div>
      </form>
    </Card>
  )
}

function OpenTripCard({ trip, canClose }: { trip: Trip; canClose: boolean }) {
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
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    close.mutate()
  }

  return (
    <Card
      title={
        <>
          <span className="font-mono">{trip.plate}</span> · {trip.origin} → {trip.destination}
        </>
      }
      actions={<span className="font-normal">{trip.driver_name}</span>}
    >
      <p className="mb-3">
        <Muted>
          Salió {formatDateTime(trip.departed_at)} con {formatKm(trip.start_km)}
        </Muted>
      </p>
      {canClose && (
        <form onSubmit={handleSubmit} className="space-y-2">
          <ErrorMessage error={close.error} />
          <div className="flex items-end gap-2">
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
              min={0}
              required
              value={endKm}
              onChange={(e) => setEndKm(e.target.value)}
            />
            <Button type="submit" variant="primary" loading={close.isPending} className="shrink-0">
              Cerrar viaje
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
