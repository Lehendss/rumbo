import { useSearchParams } from 'react-router'

/** Los parámetros de `current` con `changes` aplicados; un valor vacío se quita. */
export function withParams(current: URLSearchParams, changes: Record<string, string | undefined>): URLSearchParams {
  const next = new URLSearchParams(current)
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

/**
 * Los filtros y la vista de una pantalla viven en la URL: se pueden compartir y
 * sobreviven a recargar. Un valor vacío (o el de por omisión) se quita de la URL.
 * Varias claves a la vez van en un solo objeto: dos llamadas seguidas pisarían la primera,
 * porque react-router le pasa a cada una los parámetros del último render.
 */
export function useUrlState<K extends string>(keys: readonly K[]) {
  const [searchParams, setSearchParams] = useSearchParams()
  const values = Object.fromEntries(keys.map((key) => [key, searchParams.get(key) ?? ''])) as Record<K, string>
  function set(key: K | Partial<Record<K, string>>, value = '') {
    const changes: Record<string, string | undefined> = typeof key === 'string' ? { [key]: value } : key
    setSearchParams((current) => withParams(current, changes), { replace: true })
  }
  return [values, set] as const
}
