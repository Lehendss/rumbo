import { useOutletContext } from 'react-router'
import type { Vehicle } from '../api/types'

/** El vehículo de la ficha, para las pestañas que se muestran dentro de ella. */
export function useVehicle(): Vehicle {
  return useOutletContext<Vehicle>()
}
