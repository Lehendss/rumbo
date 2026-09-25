import { Link } from 'react-router'
import type { WorkOrder } from '../api/types'
import { formatDate, formatMoney } from '../lib/format'
import { EmptyRow, Table, Td, Th } from './Table'
import { PriorityBadge, WorkOrderStatusBadge } from './WorkOrderBadges'

export function WorkOrderTable({ orders, showPlate = true }: { orders?: WorkOrder[]; showPlate?: boolean }) {
  const columns = showPlate ? 8 : 7
  return (
    <Table>
      <thead>
        <tr>
          <Th>Orden</Th>
          {showPlate && <Th>Placa</Th>}
          <Th>Descripción</Th>
          <Th>Prioridad</Th>
          <Th>Mecánico</Th>
          <Th>Abierta</Th>
          <Th className="text-right">Total</Th>
          <Th>Estado</Th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {orders === undefined && <EmptyRow colSpan={columns}>Cargando…</EmptyRow>}
        {orders?.length === 0 && <EmptyRow colSpan={columns}>No hay órdenes de trabajo.</EmptyRow>}
        {orders?.map((order) => (
          <tr key={order.id} className="hover:bg-slate-50">
            <Td>
              <Link to={`/ordenes/${order.id}`} className="font-mono font-medium text-teal-700 hover:underline">
                {order.code}
              </Link>
            </Td>
            {showPlate && (
              <Td>
                <Link to={`/vehiculos/${order.vehicle_id}`} className="font-mono hover:underline">
                  {order.plate}
                </Link>
              </Td>
            )}
            <Td className="max-w-xs truncate">{order.description}</Td>
            <Td>
              <PriorityBadge priority={order.priority} />
            </Td>
            <Td>{order.assignee_name ?? <span className="text-slate-400">Sin asignar</span>}</Td>
            <Td>{formatDate(order.opened_at)}</Td>
            <Td className="text-right tabular-nums">{formatMoney(order.total_usd)}</Td>
            <Td>
              <WorkOrderStatusBadge status={order.status} />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
