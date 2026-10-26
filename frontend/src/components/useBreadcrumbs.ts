import { createContext, useContext, useEffect } from 'react'

export type Crumb = { label: string; href?: string }

export const SetTrail = createContext<(trail: Crumb[]) => void>(() => {})
export const Trail = createContext<Crumb[]>([])

/**
 * Lo que la pantalla agrega a las migas de pan debajo de su sección del menú, que se pone sola.
 * Por ejemplo, la ficha de un vehículo: `useBreadcrumbs([{ label: 'AAQ-8799' }])`.
 */
export function useBreadcrumbs(trail: Crumb[]) {
  const setTrail = useContext(SetTrail)
  // Las pantallas pasan un arreglo nuevo en cada render; comparamos por contenido.
  const key = JSON.stringify(trail)
  useEffect(() => {
    setTrail(JSON.parse(key) as Crumb[])
    return () => setTrail([])
  }, [key, setTrail])
}
