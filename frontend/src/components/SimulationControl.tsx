import { Tooltip } from '@cloudflare/kumo'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import type { Simulation } from '../api/types'
import { formatTime } from '../lib/format'
import { SIMULATION_KEY } from '../lib/useLive'
import { Badge } from './Badge'
import { Select } from './ui'

// «Normal» quita la aceleración: el simulador sigue a su propia velocidad (1× en producción).
const SPEEDS = [
  { value: '1', label: 'Normal' },
  { value: '10', label: '×10' },
  { value: '30', label: '×30' },
  { value: '60', label: '×60' },
]

/**
 * Control de desarrollo, solo para administradores: acelera el simulador del GPS durante una
 * hora, para ver los camiones moverse en una demo o en clase. Pedirlo otra vez extiende la hora.
 */
export function SimulationControl() {
  const queryClient = useQueryClient()
  const simulation = useQuery({ queryKey: SIMULATION_KEY, queryFn: () => api<Simulation>('/live/simulation') })
  const change = useMutation({
    mutationFn: (speed: number) => api<Simulation>('/live/simulation', { method: 'PUT', body: { speed } }),
    onSuccess: (data) => queryClient.setQueryData(SIMULATION_KEY, data),
  })
  const current = simulation.data

  return (
    <div className="flex items-center gap-2">
      {current?.speed && current.until && (
        <Tooltip content={`Lo aceleró ${current.set_by}. Vuelve a la velocidad normal a las ${formatTime(current.until)}.`}>
          <span>
            <Badge tone="warning">
              Simulación ×{current.speed} hasta {formatTime(current.until)}
            </Badge>
          </span>
        </Tooltip>
      )}
      <Select
        aria-label="Velocidad de la simulación"
        options={SPEEDS}
        value={String(current?.speed ?? 1)}
        onChange={(value) => change.mutate(Number(value))}
        disabled={!current || change.isPending}
        className="w-28"
      />
    </div>
  )
}
