import { Button, Dialog } from '@cloudflare/kumo'
import type { ReactNode } from 'react'
import { Icon } from '../rumbo/components'

/**
 * Un panel que entra por la derecha, sobre la lista: el diálogo de Kumo pegado al
 * borde, a toda la altura. Cabe junto a una tabla ancha sin quitarle columnas.
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog
        className="top-0 right-0 left-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 flex-col rounded-none sm:top-0 sm:w-[440px] data-ending-style:translate-x-full data-ending-style:scale-100 data-starting-style:translate-x-full data-starting-style:scale-100"
      >
        <div className="flex items-start justify-between gap-4 border-b border-kumo-line px-5 py-4">
          <Dialog.Title className="min-w-0 text-lg font-semibold text-kumo-strong">{title}</Dialog.Title>
          <Dialog.Close
            render={(props) => (
              <Button {...props} variant="ghost" size="sm" shape="square" aria-label="Cerrar panel">
                <Icon name="cerrar" size={18} />
              </Button>
            )}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </Dialog>
    </Dialog.Root>
  )
}
