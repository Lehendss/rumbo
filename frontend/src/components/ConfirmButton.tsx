import { Button, Dialog } from '@cloudflare/kumo'
import { WarningIcon } from '@phosphor-icons/react'

type ConfirmProps = {
  title: string
  description?: string
  confirmLabel: string
  onConfirm: () => void
}

/** Botón de una acción destructiva que pide confirmación en un diálogo antes de ejecutarla. */
export function ConfirmButton({
  children,
  disabled,
  size,
  ...confirm
}: ConfirmProps & { children: string; disabled?: boolean; size?: 'sm' | 'base' }) {
  return (
    <Dialog.Root role="alertdialog">
      <Dialog.Trigger
        render={(props) => (
          <Button {...props} variant="secondary-destructive" size={size} disabled={disabled}>
            {children}
          </Button>
        )}
      />
      <ConfirmContent {...confirm} />
    </Dialog.Root>
  )
}

/** El mismo diálogo, abierto desde fuera (por ejemplo, desde un menú de acciones de una fila). */
export function ConfirmDialog({
  open,
  onOpenChange,
  ...confirm
}: ConfirmProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root role="alertdialog" open={open} onOpenChange={onOpenChange}>
      <ConfirmContent {...confirm} />
    </Dialog.Root>
  )
}

function ConfirmContent({ title, description, confirmLabel, onConfirm }: ConfirmProps) {
  return (
    <Dialog className="p-6">
      <div className="mb-3 flex items-center gap-3">
        <WarningIcon size={22} weight="fill" className="text-kumo-danger" />
        <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
      </div>
      {description && <Dialog.Description className="text-kumo-subtle">{description}</Dialog.Description>}
      <div className="mt-6 flex justify-end gap-2">
        <Dialog.Close render={(props) => <Button {...props}>Volver</Button>} />
        <Dialog.Close
          render={(props) => (
            <Button {...props} variant="destructive" onClick={onConfirm}>
              {confirmLabel}
            </Button>
          )}
        />
      </div>
    </Dialog>
  )
}
