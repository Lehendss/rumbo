import { DropdownMenu } from '@cloudflare/kumo'
import { DotsThreeIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Button } from './ui'

/**
 * Acciones de una fila de tabla, recogidas en un menú «⋯» al final de la fila: así la tabla no se
 * llena de botones repetidos. Los hijos son RowAction (y RowActionSeparator antes de las destructivas).
 */
export function RowActions({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenu.Trigger
          render={
            <Button
              variant="ghost"
              size="sm"
              shape="square"
              icon={<DotsThreeIcon size={20} weight="bold" />}
              aria-label={label}
            />
          }
        />
        <DropdownMenu.Content align="end">{children}</DropdownMenu.Content>
      </DropdownMenu>
    </div>
  )
}

export function RowAction({
  onClick,
  danger,
  children,
}: {
  onClick: () => void
  danger?: boolean
  children: string
}) {
  return (
    <DropdownMenu.Item variant={danger ? 'danger' : 'default'} onClick={onClick}>
      {children}
    </DropdownMenu.Item>
  )
}

export const RowActionSeparator = DropdownMenu.Separator
