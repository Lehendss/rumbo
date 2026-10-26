import { Empty, LayerCard, Loader, Table as KumoTable, cn } from '@cloudflare/kumo'
import type { ComponentProps, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react'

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

// Kumo raya las filas pares. Las dejamos todas blancas y separadas por una línea fina, como el panel
// de Cloudflare: con filas cortas la línea guía el ojo igual y la tabla pesa menos.
const plainRow =
  'even:bg-kumo-base even:[--kumo-table-row-bg:var(--color-kumo-base)] [&:not(:last-child)>td]:border-b [&:not(:last-child)>td]:border-kumo-hairline'

export function Tr({ className, ...props }: ComponentProps<typeof KumoTable.Row>) {
  return <KumoTable.Row className={cn(plainRow, className)} {...props} />
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <KumoTable.Head className={cn('whitespace-nowrap', className)} {...props} />
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <KumoTable.Cell className={cn('whitespace-nowrap', className)} {...props} />
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: string }) {
  return (
    <Tr>
      <KumoTable.Cell colSpan={colSpan}>
        <Empty size="sm" title={children} />
      </KumoTable.Cell>
    </Tr>
  )
}

export function LoadingRow({ colSpan }: { colSpan: number }) {
  return (
    <Tr>
      <KumoTable.Cell colSpan={colSpan}>
        <div className="flex justify-center py-6">
          <Loader />
        </div>
      </KumoTable.Cell>
    </Tr>
  )
}
