import { Empty, LayerCard, Loader, Table as KumoTable, cn } from '@cloudflare/kumo'
import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react'

/** Tabla dentro de su tarjeta. Los hijos son TableHead (con Th) y TableBody (con Tr y Td). */
export function Table({ children }: { children: ReactNode }) {
  return (
    <LayerCard className="overflow-x-auto">
      <KumoTable>{children}</KumoTable>
    </LayerCard>
  )
}

export function TableHead({ children }: { children: ReactNode }) {
  return (
    <KumoTable.Header variant="compact">
      <KumoTable.Row>{children}</KumoTable.Row>
    </KumoTable.Header>
  )
}

export const TableBody = KumoTable.Body
export const Tr = KumoTable.Row

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <KumoTable.Head className={cn('whitespace-nowrap', className)} {...props} />
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <KumoTable.Cell className={cn('whitespace-nowrap', className)} {...props} />
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: string }) {
  return (
    <KumoTable.Row>
      <KumoTable.Cell colSpan={colSpan}>
        <Empty size="sm" title={children} />
      </KumoTable.Cell>
    </KumoTable.Row>
  )
}

export function LoadingRow({ colSpan }: { colSpan: number }) {
  return (
    <KumoTable.Row>
      <KumoTable.Cell colSpan={colSpan}>
        <div className="flex justify-center py-6">
          <Loader />
        </div>
      </KumoTable.Cell>
    </KumoTable.Row>
  )
}
