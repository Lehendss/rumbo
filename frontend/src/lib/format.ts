const kmFormat = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 })

export function formatKm(km: number): string {
  return `${kmFormat.format(km)} km`
}
