import type { MaintenanceStatus, VehicleStatus, VehicleType } from '../api/types'

export const vehicleTypeLabels: Record<VehicleType, string> = {
  heavy_truck: 'Camión pesado',
  light_truck: 'Camión liviano',
  van: 'Furgoneta',
  pickup: 'Camioneta',
}

export const vehicleStatusLabels: Record<VehicleStatus, string> = {
  active: 'Activo',
  in_shop: 'En taller',
  out_of_service: 'Fuera de servicio',
  retired: 'Dado de baja',
}

export const bases = ['Cuenca', 'Guayaquil'] as const

export const maintenanceStatusLabels: Record<MaintenanceStatus, string> = {
  ok: 'Al día',
  due_soon: 'Por vencer',
  overdue: 'Vencido',
}
