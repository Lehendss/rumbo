// La empresa opera en Ecuador: todas las fechas se muestran en su hora,
// sin importar la zona horaria del navegador.
const TIME_ZONE = 'America/Guayaquil'

const kmFormat = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 })
const moneyFormat = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
const dateFormat = new Intl.DateTimeFormat('es-EC', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const dateTimeFormat = new Intl.DateTimeFormat('es-EC', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatKm(km: number): string {
  return `${kmFormat.format(km)} km`
}

export function formatMoney(amount: string | number): string {
  return moneyFormat.format(Number(amount))
}

/** 06/03/2026 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  return dateFormat.format(new Date(value))
}

/** 06/03/2026, 10:30 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return dateTimeFormat.format(new Date(value))
}

/** Fecha de hoy en Ecuador, como AAAA-MM-DD (sirve para comparar con fechas de la API). */
export function todayInEcuador(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())
}
