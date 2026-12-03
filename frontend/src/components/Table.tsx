import { Empty, LayerCard, Loader, Table as KumoTable, cn } from '@cloudflare/kumo'
import { CaretDownIcon, CaretUpIcon } from '@phosphor-icons/react'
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

/**
 * Un encabezado que ordena. `sort` es la columna (`placa`) o la columna al revés
 * (`-placa`); vacío, el orden de por omisión de la tabla, `defaultSort`. Un clic
 * ordena ascendente; otro, descendente; el tercero vuelve al de por omisión. Una
 * columna `''` es la del orden de por omisión cuando no es una columna (Estado).
 */
export function SortableTh({
  column,
  label,
  sort,
  onSort,
  defaultSort = '',
  className,
}: {
  column: string
  label: string
  sort: string
  onSort: (value: string) => void
  defaultSort?: string
  className?: string
}) {
  const effective = sort || defaultSort
  const active = column === '' ? effective === '' : effective.replace(/^-/, '') === column
  const descending = effective.startsWith('-')
  let next = column === '' ? '' : !active ? column : !descending ? `-${column}` : ''
  // Volver al de por omisión no puede dejarlo igual: en su columna, alterna.
  if (column && (next || defaultSort) === effective) next = column
  if (next === defaultSort) next = ''
  return (
    <Th className={className} aria-sort={active && column ? (descending ? 'descending' : 'ascending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(next)}
        className={cn('inline-flex items-center gap-1 hover:text-kumo-strong', active && 'text-kumo-strong')}
      >
        {label}
        {active && column && (descending ? <CaretDownIcon size={12} /> : <CaretUpIcon size={12} />)}
      </button>
    </Th>
  )
}
