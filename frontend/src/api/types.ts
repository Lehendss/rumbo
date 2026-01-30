export type User = {
  id: number
  name: string
  email: string
}

export type VehicleType = 'heavy_truck' | 'light_truck' | 'van' | 'pickup'
export type VehicleStatus = 'active' | 'in_shop' | 'out_of_service' | 'retired'
export type Base = 'Cuenca' | 'Guayaquil'

export type Vehicle = {
  id: number
  plate: string
  make: string
  model: string
  year: number
  type: VehicleType
  base: Base
  odometer_km: number
  status: VehicleStatus
  created_at: string
}
