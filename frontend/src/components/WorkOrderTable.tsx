import type { WorkOrder } from '../api/types'
import { formatDate, formatMoney } from '../lib/format'
import { EmptyRow, LoadingRow, Table, TableBody, TableHead, Td, Th, Tr } from './Table'
import { Link, Muted } from './ui'
import { PriorityBadge, WorkOrderStatusBadge } from './WorkOrderBadges'

export function WorkOrderTable({ orders, showPlate = true }: { orders?: WorkOrder[]; showPlate?: boolean }) {
  const columns = showPlate ? 8 : 7
  return (
    <Table>
      <TableHead>
        <Th>Orden</Th>
        {showPlate && <Th>Placa</Th>}
        <Th>Descripción</Th>
        <Th>Prioridad</Th>
        <Th>Mecánico</Th>
        <Th>Abierta</Th>
        <Th className="text-right">Total</Th>
        <Th>Estado</Th>
      </TableHead>
      <TableBody>
        {orders === undefined && <LoadingRow colSpan={columns} />}
        {orders?.length === 0 && <EmptyRow colSpan={columns}>No hay órdenes de trabajo.</EmptyRow>}
        {orders?.map((order) => (
          <Tr key={order.id}>
            <Td>
              <Link href={`/ordenes/${order.id}`} className="font-mono">
                {order.code}
              </Link>
            </Td>
            {showPlate && (
              <Td>
                <Link href={`/vehiculos/${order.vehicle_id}`} variant="current" className="font-mono">
                  {order.plate}
                </Link>
              </Td>
            )}
            <Td className="max-w-xs truncate">{order.description}</Td>
            <Td>
              <PriorityBadge priority={order.priority} />
            </Td>
            <Td>{order.assignee_name ?? <Muted>Sin asignar</Muted>}</Td>
            <Td>{formatDate(order.opened_at)}</Td>
            <Td className="text-right tabular-nums">{formatMoney(order.total_usd)}</Td>
            <Td>
              <WorkOrderStatusBadge status={order.status} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  )
}
