import { describe, expect, it } from 'vitest'
import type { LiveRoad } from '../api/types'
import { heading, labelPlacer, lens, orientRoad, pointAt } from './liveMap'

const road: LiveRoad = {
  origin: 'Cuenca',
  destination: 'Azogues',
  km: 33,
  points: [
    { name: 'Cuenca', lat: -2.897, lon: -79.004, km: 0 },
    { name: 'El Descanso', lat: -2.822, lon: -78.879, km: 18 },
    { name: 'Azogues', lat: -2.74, lon: -78.847, km: 33 },
  ],
}

describe('orientRoad', () => {
  it('devuelve la carretera en el sentido declarado', () => {
    expect(orientRoad([road], 'Cuenca', 'Azogues')?.map((p) => p.km)).toEqual([0, 18, 33])
  })

  it('la invierte para el viaje de vuelta, con los km desde el nuevo origen', () => {
    const back = orientRoad([road], 'Azogues', 'Cuenca')
    expect(back?.map((p) => p.name)).toEqual(['Azogues', 'El Descanso', 'Cuenca'])
    expect(back?.map((p) => p.km)).toEqual([0, 15, 33])
  })

  it('no inventa carreteras', () => {
    expect(orientRoad([road], 'Cuenca', 'Quito')).toBeNull()
  })
})

describe('pointAt', () => {
  it('interpola entre dos puntos', () => {
    const p = pointAt(road.points, 9)
    expect(p.lat).toBeCloseTo((-2.897 + -2.822) / 2)
  })

  it('se queda en los extremos', () => {
    expect(pointAt(road.points, -5)).toEqual({ lat: -2.897, lon: -79.004 })
    expect(pointAt(road.points, 99)).toEqual({ lat: -2.74, lon: -78.847 })
  })
})

describe('lens', () => {
  const project = lens({ lat: -2.897, lon: -79.004 })
  const distance = (lat: number, lon: number) => Math.hypot(...project(lat, lon))

  it('agranda lo cercano a Cuenca más que lo lejano', () => {
    const near = distance(-2.74, -78.847) / 24.5 // Azogues, ~24 km en línea recta
    const far = distance(-3.993, -79.204) / 123 // Loja, ~123 km
    expect(near).toBeGreaterThan(1.8)
    expect(far).toBeLessThan(1.05)
  })

  it('no cambia el orden: lo que está más lejos sigue más lejos', () => {
    let previous = 0
    for (let k = 0.01; k < 1.5; k += 0.01) {
      const d = distance(-2.897, -79.004 - k)
      expect(d).toBeGreaterThan(previous)
      previous = d
    }
  })
})

describe('heading', () => {
  it('mide desde el norte en sentido horario', () => {
    expect(heading([0, 0], [0, -10])).toBeCloseTo(0)
    expect(heading([0, 0], [10, 0])).toBeCloseTo(90)
    expect(heading([0, 0], [0, 10])).toBeCloseTo(180)
  })
})

describe('labelPlacer', () => {
  it('mueve una etiqueta que chocaría con otra', () => {
    const placer = labelPlacer(400, 400)
    const a = placer.place(100, 100, 'Cuenca', 14, 10)
    const b = placer.place(100, 100, 'Cuenca', 14, 10)
    expect(a).not.toBeNull()
    expect(b).not.toBeNull()
    expect([b?.x, b?.y, b?.anchor]).not.toEqual([a?.x, a?.y, a?.anchor])
  })

  it('omite la etiqueta que no entra, salvo que sea obligatoria', () => {
    const placer = labelPlacer(400, 400)
    placer.block(200, 200, 150)
    expect(placer.place(200, 200, 'Jadán', 11, 6)).toBeNull()
    expect(placer.place(200, 200, 'Jadán', 11, 6, { force: true })).not.toBeNull()
  })

  it('una obligatoria sin lugar libre se queda dentro del dibujo', () => {
    const placer = labelPlacer(400, 400)
    placer.block(20, 200, 30) // todo alrededor ocupado, y a la izquierda no hay espacio
    const placed = placer.place(20, 200, 'Guayaquil', 14, 11, { force: true, left: true })
    expect(placed?.anchor).not.toBe('end')
  })

  it('prueba primero a la izquierda si se lo piden', () => {
    expect(labelPlacer(400, 400).place(200, 200, 'Machala', 13, 11, { left: true })?.anchor).toBe('end')
  })
})
