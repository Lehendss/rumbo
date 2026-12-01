import { useEffect, useMemo, useRef, useState } from 'react'
import type { LiveCity, LiveRoad, LiveTrip } from '../api/types'
import { fitProjection, heading, labelPlacer, lens, orientRoad, pointAt, type Placed, type XY } from '../lib/liveMap'
import { formatTime } from '../lib/format'

// Las sedes se dibujan más grandes.
const BASES = ['Cuenca', 'Guayaquil']
// Ciudades cuya etiqueta va a la izquierda: a su derecha pasan las carreteras.
const LABEL_LEFT = ['Guayaquil', 'Machala']

// Solo para orientarse: el golfo de Guayaquil y el Parque Nacional El Cajas, a grandes rasgos.
const SEA: [number, number][] = [
  [-2.3, -79.93], [-2.4, -79.97], [-2.52, -79.9], [-2.62, -79.8], [-2.78, -79.74], [-2.98, -79.86],
  [-3.16, -79.92], [-3.27, -80.01], [-3.42, -80.12], [-3.5, -80.3], [-3.55, -81.5], [-2.48, -81.5],
  [-2.42, -80.4],
]
const CAJAS = { lat: -2.8, lon: -79.235 }

type Props = {
  roads: LiveRoad[]
  cities: LiveCity[]
  trips: LiveTrip[]
  highlighted: number | null
  onSelect: (trip: LiveTrip) => void
  onHighlight: (trip: LiveTrip | null) => void
}

/** El mapa del Austro con los camiones en ruta, cada uno una flecha hacia donde va. */
export function LiveMap(props: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.round(width), height: Math.round(height) })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    // Alto según el ancho: el Austro es más alto que ancho. Con la columna de viajes al lado (lg),
    // un alto fijo.
    <div ref={ref} className="relative h-[min(125vw,620px)] lg:h-[680px]">
      {size && size.width > 0 && <MapDrawing {...props} {...size} />}
    </div>
  )
}

type Truck = { trip: LiveTrip; at: XY; angle: number; plate: Placed | null }

function MapDrawing({
  roads,
  cities,
  trips,
  highlighted,
  onSelect,
  onHighlight,
  width,
  height,
}: Props & { width: number; height: number }) {
  const narrow = width < 520

  const project = useMemo(() => {
    const cuenca = cities.find((c) => c.name === 'Cuenca') ?? cities[0]
    const everything = roads.flatMap((r) => r.points)
    // En pantallas angostas, una franja a la derecha para los nombres de Paute y Gualaceo, que
    // quedan en el borde: sin ella, la etiqueta termina lejos de su punto.
    const labelRoom = narrow ? 56 : 0
    return fitProjection(lens(cuenca), everything, width - labelRoom, height, narrow ? 24 : 40)
  }, [roads, cities, width, height, narrow])

  const drawing = useMemo(() => {
    const placer = labelPlacer(width, height)
    const cityLabels = cities.map((city) => {
      const at = project(city.lat, city.lon)
      placer.block(at[0], at[1], 8)
      return { city, at }
    })

    const trucks: Truck[] = []
    for (const trip of trips) {
      const points = orientRoad(roads, trip.origin, trip.destination)
      if (!points) continue // un viaje viejo a una ciudad sin carretera en el mapa
      const at = project(...latLon(pointAt(points, trip.km_done)))
      const behind = project(...latLon(pointAt(points, trip.km_done - 3)))
      const ahead = project(...latLon(pointAt(points, trip.km_done + 3)))
      placer.block(at[0], at[1], 10)
      trucks.push({ trip, at, angle: heading(behind, ahead), plate: null })
    }

    const placedCities = cityLabels.map(({ city, at }) => {
      const base = BASES.includes(city.name)
      const size = base ? 14 : 13
      const label = placer.place(at[0], at[1], city.name, size, 11, {
        force: true,
        left: LABEL_LEFT.includes(city.name),
      })
      return { city, at, base, size, label }
    })

    // Las placas, primero las de los camiones con incidente o resaltados: esas siempre se ven.
    const priority = (t: Truck) => (t.trip.incidents.length > 0 || t.trip.id === highlighted ? 0 : 1)
    for (const truck of [...trucks].sort((a, b) => priority(a) - priority(b))) {
      truck.plate = placer.place(truck.at[0], truck.at[1], truck.trip.plate, 11.5, 13, { force: priority(truck) === 0 })
    }

    const towns: { name: string; at: XY; label: Placed | null }[] = []
    const seen = new Set(cities.map((c) => c.name))
    for (const road of roads) {
      for (const point of road.points) {
        if (seen.has(point.name)) continue
        seen.add(point.name)
        const at = project(point.lat, point.lon)
        towns.push({ name: point.name, at, label: narrow ? null : placer.place(at[0], at[1], point.name, 11, 6) })
      }
    }
    const cajas = project(CAJAS.lat, CAJAS.lon)
    const cajasLabel = narrow ? null : placer.place(cajas[0], cajas[1] + 22, 'P. N. El Cajas', 11, 0)
    return { placedCities, trucks, towns, cajas, cajasLabel }
  }, [roads, cities, trips, highlighted, project, width, height, narrow])

  const path = (points: { lat: number; lon: number }[]) =>
    points
      .map((p, i) => {
        const [x, y] = project(p.lat, p.lon)
        return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join('')
  const scale = project(-2.8, -79.0)[0] - project(-2.8, -79.01)[0] // px por centésima de grado, para el parque

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 size-full"
      role="img"
      aria-label="Mapa del Austro con los camiones en ruta"
    >
      <path d={`${path(SEA.map(([lat, lon]) => ({ lat, lon })))}Z`} className="fill-kumo-info-tint" />
      <ellipse
        cx={drawing.cajas[0]}
        cy={drawing.cajas[1]}
        rx={scale * 14}
        ry={scale * 10}
        className="fill-kumo-success-tint"
      />
      {roads.map((road) => (
        <path
          key={`${road.origin}-${road.destination}`}
          d={path(road.points)}
          fill="none"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-kumo-interact"
        />
      ))}
      {drawing.towns.map((town) => (
        <circle key={town.name} cx={town.at[0]} cy={town.at[1]} r={2} className="fill-kumo-interact" />
      ))}
      {drawing.placedCities.map(({ city, at, base }) => (
        <circle
          key={city.name}
          cx={at[0]}
          cy={at[1]}
          r={base ? 6.5 : 5}
          strokeWidth={base ? 2.5 : 2}
          className="fill-kumo-base stroke-current text-kumo-strong"
        />
      ))}

      {drawing.towns.map(
        (town) =>
          town.label && (
            <MapText key={town.name} placed={town.label} size={11} className="text-kumo-subtle">
              {town.name}
            </MapText>
          ),
      )}
      {drawing.cajasLabel && (
        <MapText placed={drawing.cajasLabel} size={11} className="text-kumo-subtle italic">
          P. N. El Cajas
        </MapText>
      )}
      {drawing.placedCities.map(
        ({ city, base, size, label }) =>
          label && (
            <MapText
              key={city.name}
              placed={label}
              size={size}
              className={base ? 'font-semibold text-kumo-strong' : 'font-medium text-kumo-strong'}
            >
              {city.name}
            </MapText>
          ),
      )}

      {drawing.trucks.map((truck) => (
        <TruckMarker
          key={truck.trip.id}
          truck={truck}
          highlighted={truck.trip.id === highlighted}
          onSelect={onSelect}
          onHighlight={onHighlight}
        />
      ))}
    </svg>
  )
}

function TruckMarker({
  truck,
  highlighted,
  onSelect,
  onHighlight,
}: {
  truck: Truck
  highlighted: boolean
  onSelect: (trip: LiveTrip) => void
  onHighlight: (trip: LiveTrip | null) => void
}) {
  const { trip, at, angle, plate } = truck
  const incident = trip.incidents.length > 0
  return (
    // El grupo se mueve con una transición: entre dos posiciones el camión avanza, no salta.
    <g
      role="button"
      tabIndex={0}
      aria-label={`${trip.plate} hacia ${trip.destination}, llega ${formatTime(trip.eta)}`}
      className="cursor-pointer outline-none motion-safe:transition-transform motion-safe:duration-[1800ms] motion-safe:ease-linear"
      style={{ transform: `translate(${at[0]}px, ${at[1]}px)` }}
      onClick={() => onSelect(trip)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(trip)
        }
      }}
      onMouseEnter={() => onHighlight(trip)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(trip)}
      onBlur={() => onHighlight(null)}
    >
      <title>{`${trip.plate} → ${trip.destination} · llega ${formatTime(trip.eta)}`}</title>
      {incident && (
        <circle
          r={11}
          fill="none"
          strokeWidth={2}
          className="origin-center animate-ping stroke-kumo-warning [transform-box:fill-box] motion-reduce:hidden"
        />
      )}
      {highlighted && <circle r={16} className={incident ? 'fill-kumo-warning/20' : 'fill-kumo-brand/20'} />}
      <circle r={14} fill="transparent" />
      <path
        d="M0 -9 L7 7 L0 3.5 L-7 7 Z"
        transform={`rotate(${angle.toFixed(0)}) scale(${highlighted ? 1.3 : 1})`}
        strokeWidth={2}
        strokeLinejoin="round"
        className={incident ? 'fill-kumo-warning stroke-kumo-base' : 'fill-kumo-brand stroke-kumo-base'}
      />
      {plate && (
        <MapText
          placed={{ ...plate, x: plate.x - at[0], y: plate.y - at[1] }}
          size={11.5}
          className={incident ? 'font-semibold text-kumo-warning' : 'font-semibold text-kumo-link'}
        >
          {trip.plate}
        </MapText>
      )}
    </g>
  )
}

/** Texto del mapa con un borde del color del fondo, para que se lea encima de las líneas. */
function MapText({
  placed,
  size,
  className,
  children,
}: {
  placed: Placed
  size: number
  className: string
  children: string
}) {
  return (
    <text
      x={placed.x}
      y={placed.y}
      textAnchor={placed.anchor}
      fontSize={size}
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
      className={`pointer-events-none fill-current stroke-kumo-base ${className}`}
    >
      {children}
    </text>
  )
}

function latLon(p: { lat: number; lon: number }): [number, number] {
  return [p.lat, p.lon]
}
