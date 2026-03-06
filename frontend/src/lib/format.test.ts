import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatKm, formatMoney } from './format'

describe('formatKm', () => {
  it('separa los miles con punto', () => {
    expect(formatKm(182000)).toBe('182.000 km')
  })
})

describe('formatMoney', () => {
  it('muestra dólares con dos decimales', () => {
    expect(formatMoney('85.5')).toBe('$85,50')
  })
})

describe('fechas en hora de Ecuador', () => {
  it('convierte UTC a la hora local', () => {
    expect(formatDateTime('2026-03-06T15:30:00Z')).toBe('06/03/2026, 10:30')
  })

  it('cambia de día si en UTC ya es mañana', () => {
    expect(formatDate('2026-03-07T02:00:00Z')).toBe('06/03/2026')
  })

  it('muestra un guion si no hay fecha', () => {
    expect(formatDate(null)).toBe('—')
  })
})
