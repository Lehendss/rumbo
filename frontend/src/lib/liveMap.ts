// Geometría del mapa de «En vivo»: proyectar, ubicar a cada camión en su carretera y repartir
// las etiquetas sin que se pisen. Funciones puras: el componente solo dibuja lo que salga de aquí.
import type { LiveRoad, RoadPoint } from '../api/types'

export type XY = [number, number]

/** La carretera en el sentido del viaje (en la API cada una viene una sola vez). */
export function orientRoad(roads: LiveRoad[], origin: string, destination: string): RoadPoint[] | null {
  for (const road of roads) {
    if (road.origin === origin && road.destination === destination) return road.points
    if (road.origin === destination && road.destination === origin) {
      return [...road.points].reverse().map((p) => ({ ...p, km: Math.round((road.km - p.km) * 10) / 10 }))
    }
  }
  return null
}

/** Latitud y longitud a `km` del inicio del recorrido; se queda en los extremos. */
export function pointAt(points: RoadPoint[], km: number): { lat: number; lon: number } {
  const last = points[points.length - 1]
  const k = Math.min(Math.max(km, 0), last.km)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (k <= b.km) {
      const t = b.km === a.km ? 0 : (k - a.km) / (b.km - a.km)
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t }
    }
  }
  return { lat: last.lat, lon: last.lon }
}

// Lupa alrededor de Cuenca: Azogues, Paute y Gualaceo están a 20-30 km y la ruta más larga
// pasa de 200. Cerca del centro las distancias crecen hasta LENS_ZOOM veces y a unos 90 km
// vuelven a ser las reales. El orden y la dirección de todo se conservan.
const LENS_ZOOM = 2.4
const LENS_RADIUS_KM = 34
const KM_PER_DEG_LAT = 110.57

export function lens(center: { lat: number; lon: number }) {
  const kmPerDegLon = 111.32 * Math.cos((Math.abs(center.lat) * Math.PI) / 180)
  return (lat: number, lon: number): XY => {
    const x = (lon - center.lon) * kmPerDegLon
    const y = (center.lat - lat) * KM_PER_DEG_LAT
    const d = Math.hypot(x, y)
    const f = 1 + (LENS_ZOOM - 1) * Math.exp(-((d / LENS_RADIUS_KM) ** 2))
    return [x * f, y * f]
  }
}

/** Ajusta la lupa al tamaño del dibujo: todo cabe, centrado, con margen. */
export function fitProjection(
  project: (lat: number, lon: number) => XY,
  points: { lat: number; lon: number }[],
  width: number,
  height: number,
  margin: number,
) {
  const xy = points.map((p) => project(p.lat, p.lon))
  const xs = xy.map((p) => p[0])
  const ys = xy.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = Math.min((width - 2 * margin) / (x1 - x0 || 1), (height - 2 * margin) / (y1 - y0 || 1))
  const ox = (width - scale * (x1 - x0)) / 2 - x0 * scale
  const oy = (height - scale * (y1 - y0)) / 2 - y0 * scale
  return (lat: number, lon: number): XY => {
    const [x, y] = project(lat, lon)
    return [ox + x * scale, oy + y * scale]
  }
}

/** Ángulo en grados (0 = hacia arriba, sentido horario) de `from` a `to` en pantalla. */
export function heading(from: XY, to: XY): number {
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI + 90
}

export type Anchor = 'start' | 'middle' | 'end'
export type Placed = { x: number; y: number; anchor: Anchor }
type Box = [number, number, number, number]

/**
 * Reparte etiquetas sin que se pisen: cada una prueba posiciones alrededor de su punto, en orden,
 * y se queda con la primera libre. Las que se piden primero tienen prioridad (ciudades, luego
 * camiones, luego pueblos). Con `force`, una etiqueta sin lugar libre se dibuja igual en su
 * primera posición; sin él, se omite.
 */
export function labelPlacer(width: number, height: number) {
  const taken: Box[] = []
  const overlaps = (b: Box) => taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])

  return {
    /** Reserva un área (un punto, un camión) para que ninguna etiqueta caiga encima. */
    block(x: number, y: number, r: number) {
      taken.push([x - r, y - r, x + r, y + r])
    },
    place(
      x: number,
      y: number,
      text: string,
      size: number,
      gap: number,
      { force = false, left = false }: { force?: boolean; left?: boolean } = {},
    ): Placed | null {
      // Ancho estimado del texto: holgado, mejor que una etiqueta en negrita se corte en el borde.
      const w = text.length * size * 0.62
      const right: [number, number, Anchor] = [gap, size * 0.35, 'start']
      const leftSide: [number, number, Anchor] = [-gap, size * 0.35, 'end']
      const candidates: [number, number, Anchor][] = [
        ...(left ? [leftSide, right] : [right, leftSide]),
        [0, -gap - 2, 'middle'],
        [0, gap + size, 'middle'],
        [gap - 2, -gap + 2, 'start'],
        [-gap + 2, -gap + 2, 'end'],
        [gap - 2, gap + size - 3, 'start'],
        [-gap + 2, gap + size - 3, 'end'],
      ]
      // Si es obligatoria y no hay lugar libre: la primera posición que al menos quede dentro.
      let fallback: { placed: Placed; box: Box } | null = null
      for (const [dx, dy, anchor] of candidates) {
        const left = anchor === 'end' ? x + dx - w : anchor === 'middle' ? x + dx - w / 2 : x + dx
        const box: Box = [left - 2, y + dy - size + 2, left + w + 2, y + dy + 3]
        const inside = box[0] >= 2 && box[2] <= width - 2 && box[1] >= 2 && box[3] <= height - 2
        if (inside && !overlaps(box)) {
          taken.push(box)
          return { x: x + dx, y: y + dy, anchor }
        }
        if (inside) fallback ??= { placed: { x: x + dx, y: y + dy, anchor }, box }
      }
      if (!force) return null
      if (fallback) {
        taken.push(fallback.box)
        return fallback.placed
      }
      const [dx, dy, anchor] = candidates[0]
      return { x: x + dx, y: y + dy, anchor }
    },
  }
}
